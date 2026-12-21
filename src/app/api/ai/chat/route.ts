import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/server/auth/require-user";
import {
  generateAiCompletion,
  selectActiveProvider,
  type AiProviderId,
} from "@/server/ai/providers";
import {
  checkAiRateAndUsageLimits,
  validatePromptInput,
} from "@/server/ai/security";
import { retrieveAuthorizedContext } from "@/server/ai/rag";
import { buildLexiSystemPrompt } from "@/server/ai/prompts";

const chatPayloadSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  conversationId: z.string().uuid().optional().nullable(),
  prompt: z.string(),
  mode: z.enum(["chat", "document_analysis"]).default("chat"),
  clientId: z.string().uuid().optional().nullable(),
  caseId: z.string().uuid().optional().nullable(),
  documentId: z.string().uuid().optional().nullable(),
  preferredProvider: z
    .enum(["local_ollama", "groq_free", "huggingface_free", "openrouter_free"])
    .optional(),
  allowExternalFreeProvider: z.boolean().default(false),
});

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = chatPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request parameters" }, { status: 400 });
  }

  const promptCheck = validatePromptInput(parsed.data.prompt);
  if (!promptCheck.ok) {
    return NextResponse.json({ error: promptCheck.error }, { status: 400 });
  }

  const rateCheck = await checkAiRateAndUsageLimits(auth.supabase, auth.user.id);
  if (!rateCheck.allowed) {
    return NextResponse.json({ error: rateCheck.error }, { status: 429 });
  }

  const providerCheck = selectActiveProvider({
    preferredProvider: parsed.data.preferredProvider as AiProviderId | undefined,
    allowExternalFreeProvider: parsed.data.allowExternalFreeProvider,
  });

  if (!providerCheck.ok) {
    return NextResponse.json(
      { error: providerCheck.message, code: providerCheck.code },
      { status: 503 }
    );
  }

  // Create or verify conversation ownership
  let conversationId = parsed.data.conversationId ?? null;
  if (conversationId) {
    const { data: existingConv } = await auth.supabase
      .from("ai_conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("owner_user_id", auth.user.id)
      .maybeSingle();
    if (!existingConv) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
  } else {
    const { data: createdConv, error: convErr } = await auth.supabase
      .from("ai_conversations")
      .insert({
        owner_user_id: auth.user.id,
        client_id: parsed.data.clientId || null,
        case_id: parsed.data.caseId || null,
        document_id: parsed.data.documentId || null,
        title: promptCheck.sanitized.slice(0, 80),
      })
      .select("id")
      .single();

    if (convErr || !createdConv) {
      return NextResponse.json(
        { error: convErr?.message ?? "Failed to create conversation" },
        { status: 500 }
      );
    }
    conversationId = createdConv.id;
  }

  // Persist user message
  await auth.supabase.from("ai_messages").insert({
    owner_user_id: auth.user.id,
    conversation_id: conversationId,
    role: "user",
    content: promptCheck.sanitized,
  });

  // Retrieve strictly authorized RAG context & log read-only tool runs
  const rag = await retrieveAuthorizedContext({
    supabase: auth.supabase,
    ownerUserId: auth.user.id,
    conversationId,
    query: promptCheck.sanitized,
    clientId: parsed.data.clientId,
    caseId: parsed.data.caseId,
    documentId: parsed.data.documentId,
  });

  const { data: historyRows } = await auth.supabase
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .eq("owner_user_id", auth.user.id)
    .order("created_at", { ascending: true })
    .limit(10);

  const systemPrompt = buildLexiSystemPrompt({
    locale: parsed.data.locale,
    mode: parsed.data.mode,
  });

  const contextSection =
    rag.evidenceBlocks.length > 0
      ? `\n\nAUTHORIZED WORKSPACE CONTEXT:\n${rag.evidenceBlocks.join("\n\n")}`
      : "\n\nNo matching private documents were found in the lawyer's workspace for this query.";

  const messagesForModel: Array<{ role: "user" | "assistant"; content: string }> =
    (historyRows ?? [])
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

  if (messagesForModel.length > 0) {
    const last = messagesForModel[messagesForModel.length - 1];
    last.content = `${last.content}${contextSection}`;
  }

  try {
    const completion = await generateAiCompletion(
      {
        systemPrompt,
        messages: messagesForModel,
        allowExternalFreeProvider: parsed.data.allowExternalFreeProvider,
      },
      providerCheck.provider.id
    );

    await auth.supabase.from("ai_messages").insert({
      owner_user_id: auth.user.id,
      conversation_id: conversationId,
      role: "assistant",
      content: completion.content,
      citations: rag.citations,
      provider_name: completion.provider,
      model_name: completion.model,
      tool_runs: rag.toolRuns,
      usage_metadata: {
        tokensIn: completion.tokensIn,
        tokensOut: completion.tokensOut,
      },
    });

    await auth.supabase.from("usage_records").insert({
      owner_user_id: auth.user.id,
      provider_name: completion.provider,
      model_name: completion.model,
      tokens_in: completion.tokensIn,
      tokens_out: completion.tokensOut,
    });

    return NextResponse.json({
      conversationId,
      content: completion.content,
      citations: rag.citations,
      toolRuns: rag.toolRuns,
      provider: completion.provider,
      model: completion.model,
    });
  } catch (err) {
    return NextResponse.json(
      {
        conversationId,
        error: err instanceof Error ? err.message : "AI provider request failed.",
      },
      { status: 502 }
    );
  }
}
