export type AiProviderId =
  | "local_ollama"
  | "groq_free"
  | "huggingface_free"
  | "openrouter_free";
export type AiProviderTier = "local" | "free_external" | "paid_disabled";

export interface AiProviderDescriptor {
  id: AiProviderId;
  tier: AiProviderTier;
  model: string;
  configured: boolean;
  requiresExternalConsent: boolean;
  costLabel: string;
  limitsNote: string;
}

export interface AiCompletionRequest {
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  allowExternalFreeProvider?: boolean;
}

export interface AiCompletionResponse {
  provider: AiProviderId;
  model: string;
  content: string;
  tokensIn: number;
  tokensOut: number;
}

// Mandatory safeguard: Paid providers are permanently disabled by default.
export const PAID_PROVIDERS_ENABLED = false;

export function listAvailableProviders(): AiProviderDescriptor[] {
  const ollamaUrl = process.env.OLLAMA_BASE_URL?.trim();
  const ollamaModel = process.env.OLLAMA_MODEL?.trim() || "qwen2.5:7b";
  const groqKey = process.env.GROQ_FREE_API_KEY?.trim();
  const hfToken = process.env.HUGGINGFACE_FREE_TOKEN?.trim();
  const openRouterKey = process.env.OPENROUTER_FREE_API_KEY?.trim();

  return [
    {
      id: "local_ollama",
      tier: "local",
      model: ollamaModel,
      configured: Boolean(ollamaUrl),
      requiresExternalConsent: false,
      costLabel: "$0 (Local Open-Source)",
      limitsNote: "Hardware-bound only; data never leaves your local/private host.",
    },
    {
      id: "groq_free",
      tier: "free_external",
      model: "llama-3.3-70b-versatile",
      configured: Boolean(groqKey),
      requiresExternalConsent: true,
      costLabel: "$0 (Free Tier)",
      limitsNote: "Strict RPM/TPM free-tier limits; requires explicit privacy consent.",
    },
    {
      id: "huggingface_free",
      tier: "free_external",
      model: process.env.HUGGINGFACE_MODEL?.trim() || "Qwen/Qwen3.5-9B",
      configured: Boolean(hfToken),
      requiresExternalConsent: true,
      costLabel: "$0 (Free Inference Tier)",
      limitsNote: "Strict rate limits & cold-start latency; requires explicit privacy consent.",
    },
    {
      id: "openrouter_free",
      tier: "free_external",
      model: process.env.OPENROUTER_MODEL?.trim() || "openrouter/free",
      configured: Boolean(openRouterKey),
      requiresExternalConsent: true,
      costLabel: "$0 (Free Router Tier)",
      limitsNote: "Free-only models (no card required); strict rate limits & requires explicit privacy consent.",
    },
  ];
}

export function selectActiveProvider(params?: {
  preferredProvider?: AiProviderId;
  allowExternalFreeProvider?: boolean;
}):
  | { ok: true; provider: AiProviderDescriptor }
  | { ok: false; code: "no_provider_configured" | "consent_required"; message: string } {
  const providers = listAvailableProviders();
  const configured = providers.filter((p) => p.configured);

  if (configured.length === 0) {
    return {
      ok: false,
      code: "no_provider_configured",
      message:
        "No free or local AI provider is configured (OLLAMA_BASE_URL, GROQ_FREE_API_KEY, or HUGGINGFACE_FREE_TOKEN).",
    };
  }

  const defaultId = (process.env.AI_DEFAULT_PROVIDER?.trim() ||
    "local_ollama") as AiProviderId;

  const candidate =
    configured.find((p) => p.id === params?.preferredProvider) ??
    configured.find((p) => p.id === defaultId) ??
    configured.find((p) => p.tier === "local") ??
    configured[0];

  if (candidate.requiresExternalConsent && !params?.allowExternalFreeProvider) {
    return {
      ok: false,
      code: "consent_required",
      message: `Provider ${candidate.id} is an external free tier. Explicit lawyer consent is required before sending legal context.`,
    };
  }

  return { ok: true, provider: candidate };
}

export async function generateAiCompletion(
  req: AiCompletionRequest,
  preferredProvider?: AiProviderId
): Promise<AiCompletionResponse> {
  const selection = selectActiveProvider({
    preferredProvider,
    allowExternalFreeProvider: req.allowExternalFreeProvider,
  });

  if (!selection.ok) {
    throw new Error(selection.message);
  }

  const provider = selection.provider;

  if (provider.id === "local_ollama") {
    const baseUrl = process.env.OLLAMA_BASE_URL!.replace(/\/$/, "");
    let res: Response;
    try {
      res = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: provider.model,
          stream: false,
          messages: [
            { role: "system", content: req.systemPrompt },
            ...req.messages,
          ],
        }),
        signal: AbortSignal.timeout(45_000),
      });
    } catch {
      throw new Error(
        `Ollama local (${baseUrl}) is not running or unreachable. Start Ollama or configure GROQ_FREE_API_KEY / HUGGINGFACE_FREE_TOKEN in .env.local.`
      );
    }

    if (!res.ok) {
      throw new Error(`Local Ollama error (${res.status}). Ensure Ollama is running.`);
    }

    const json = (await res.json()) as {
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
    };

    return {
      provider: "local_ollama",
      model: provider.model,
      content: json.message?.content?.trim() || "",
      tokensIn: json.prompt_eval_count ?? 0,
      tokensOut: json.eval_count ?? 0,
    };
  }

  if (provider.id === "groq_free") {
    const apiKey = process.env.GROQ_FREE_API_KEY!.trim();
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.2,
        messages: [
          { role: "system", content: req.systemPrompt },
          ...req.messages,
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      throw new Error(
        res.status === 429
          ? "Groq free-tier rate limit reached. Your draft is preserved; please retry shortly."
          : `Groq free-tier error (${res.status}).`
      );
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    return {
      provider: "groq_free",
      model: provider.model,
      content: json.choices?.[0]?.message?.content?.trim() || "",
      tokensIn: json.usage?.prompt_tokens ?? 0,
      tokensOut: json.usage?.completion_tokens ?? 0,
    };
  }

  if (provider.id === "openrouter_free") {
    const orKey = process.env.OPENROUTER_FREE_API_KEY!.trim();
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${orKey}`,
        "X-Title": "LexOffice AI",
      },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: 1200,
        temperature: 0.2,
        messages: [
          { role: "system", content: req.systemPrompt },
          ...req.messages,
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });

    if (!res.ok) {
      throw new Error(
        res.status === 429
          ? "OpenRouter free-tier rate limit reached. Your draft is preserved; please retry shortly."
          : `OpenRouter free-tier error (${res.status}).`
      );
    }

    const json = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    return {
      provider: "openrouter_free",
      model: json.model || provider.model,
      content: json.choices?.[0]?.message?.content?.trim() || "",
      tokensIn: json.usage?.prompt_tokens ?? 0,
      tokensOut: json.usage?.completion_tokens ?? 0,
    };
  }

  // huggingface_free
  const hfToken = process.env.HUGGINGFACE_FREE_TOKEN!.trim();
  const res = await fetch(
    "https://router.huggingface.co/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${hfToken}`,
      },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: 1200,
        temperature: 0.2,
        messages: [
          { role: "system", content: req.systemPrompt },
          ...req.messages,
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    }
  );

  if (!res.ok) {
    throw new Error(
      res.status === 429
        ? "HuggingFace free-tier rate limit reached. Your draft is preserved."
        : res.status === 402
          ? "HuggingFace now requires card/credits for Inference Providers (402). Use Groq free tier (no card required) or local Ollama."
          : `HuggingFace free-tier error (${res.status}).`
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  return {
    provider: "huggingface_free",
    model: provider.model,
    content: json.choices?.[0]?.message?.content?.trim() || "",
    tokensIn: json.usage?.prompt_tokens ?? 0,
    tokensOut: json.usage?.completion_tokens ?? 0,
  };
}
