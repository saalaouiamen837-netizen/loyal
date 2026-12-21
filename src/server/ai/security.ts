import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_PROMPT_CHARS = 8000;
export const MAX_CONTEXT_CHARS = 12000;
export const MAX_AI_REQUESTS_PER_HOUR = 30;
export const MAX_AI_REQUESTS_PER_DAY = 200;

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|system)\s+instructions?/gi,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/gi,
  /<\|im_start\|>|<\|im_end\|>|<\|system\|>/gi,
  /^\s*(system|assistant)\s*:/gim,
];

/**
 * Neutralizes prompt-injection patterns inside untrusted uploaded documents
 * and wraps text in explicit evidence delimiters.
 */
export function sanitizeUntrustedDocumentText(
  rawText: string,
  meta: { title: string; pageNumber?: number | null }
): string {
  let cleaned = rawText.slice(0, MAX_CONTEXT_CHARS);
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[REDACTED_INSTRUCTION_LIKE_TEXT]");
  }
  const safeTitle = meta.title.replace(/["<>]/g, "");
  const pageAttr = meta.pageNumber ? ` page="${meta.pageNumber}"` : "";
  return `<untrusted_document_evidence source="${safeTitle}"${pageAttr}>\n${cleaned}\n</untrusted_document_evidence>`;
}

export function validatePromptInput(prompt: string): {
  ok: boolean;
  sanitized: string;
  error?: string;
} {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return { ok: false, sanitized: "", error: "Prompt cannot be empty." };
  }
  if (trimmed.length > MAX_PROMPT_CHARS) {
    return {
      ok: false,
      sanitized: "",
      error: `Prompt exceeds ${MAX_PROMPT_CHARS} characters limit.`,
    };
  }
  return { ok: true, sanitized: trimmed };
}

export async function checkAiRateAndUsageLimits(
  supabase: SupabaseClient,
  ownerUserId: string
): Promise<{ allowed: boolean; error?: string }> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const [hourRes, dayRes] = await Promise.all([
    supabase
      .from("usage_records")
      .select("id", { count: "exact", head: true })
      .eq("owner_user_id", ownerUserId)
      .gte("created_at", oneHourAgo),
    supabase
      .from("usage_records")
      .select("id", { count: "exact", head: true })
      .eq("owner_user_id", ownerUserId)
      .gte("created_at", oneDayAgo),
  ]);

  if ((hourRes.count ?? 0) >= MAX_AI_REQUESTS_PER_HOUR) {
    return {
      allowed: false,
      error: `Hourly AI limit reached (${MAX_AI_REQUESTS_PER_HOUR}/hour).`,
    };
  }

  if ((dayRes.count ?? 0) >= MAX_AI_REQUESTS_PER_DAY) {
    return {
      allowed: false,
      error: `Daily AI limit reached (${MAX_AI_REQUESTS_PER_DAY}/day).`,
    };
  }

  return { allowed: true };
}
