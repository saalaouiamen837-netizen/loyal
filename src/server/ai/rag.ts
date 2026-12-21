import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizePostgrestSearchTerm } from "@/lib/search-sanitize";
import { sanitizeUntrustedDocumentText } from "./security";

export const ALLOWED_READ_ONLY_TOOLS = [
  "search_clients",
  "search_cases",
  "search_documents",
  "retrieve_document_passages",
  "search_tasks_appointments",
] as const;

export type ReadOnlyToolName = (typeof ALLOWED_READ_ONLY_TOOLS)[number];

export interface DocumentCitation {
  documentId: string;
  title: string;
  pageNumber: number | null;
  excerpt: string;
}

export interface ToolRunSummary {
  toolName: ReadOnlyToolName;
  resultCount: number;
}

export interface RetrievedContext {
  evidenceBlocks: string[];
  citations: DocumentCitation[];
  toolRuns: ToolRunSummary[];
}

export function isAuthorizedReadOnlyTool(name: string): name is ReadOnlyToolName {
  return (ALLOWED_READ_ONLY_TOOLS as readonly string[]).includes(name);
}

async function logToolRun(params: {
  supabase: SupabaseClient;
  ownerUserId: string;
  conversationId: string | null;
  toolName: ReadOnlyToolName;
  inputPayload: Record<string, unknown>;
  resultCount: number;
}) {
  await params.supabase.from("ai_tool_runs").insert({
    owner_user_id: params.ownerUserId,
    conversation_id: params.conversationId,
    tool_name: params.toolName,
    input_payload: params.inputPayload,
    output_payload: { resultCount: params.resultCount },
    status: "completed",
  });
}

export async function retrieveAuthorizedContext(params: {
  supabase: SupabaseClient;
  ownerUserId: string;
  conversationId: string | null;
  query: string;
  clientId?: string | null;
  caseId?: string | null;
  documentId?: string | null;
}): Promise<RetrievedContext> {
  const { supabase, ownerUserId, conversationId, query, clientId, caseId, documentId } =
    params;

  const evidenceBlocks: string[] = [];
  const citations: DocumentCitation[] = [];
  const toolRuns: ToolRunSummary[] = [];

  const searchTerms = sanitizePostgrestSearchTerm(query)
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 4);

  // 1. Retrieve relevant passages from document_chunks (strictly owner_user_id filtered)
  let chunksQuery = supabase
    .from("document_chunks")
    .select("document_id, page_number, content, documents!inner(id, title, owner_user_id)")
    .eq("owner_user_id", ownerUserId)
    .limit(6);

  if (documentId) {
    chunksQuery = chunksQuery.eq("document_id", documentId);
  } else if (searchTerms.length > 0) {
    const orFilter = searchTerms.map((t) => `content.ilike.%${t}%`).join(",");
    chunksQuery = chunksQuery.or(orFilter);
  }

  const { data: chunkRows } = await chunksQuery;
  const chunks = (chunkRows ?? []) as unknown as Array<{
    document_id: string;
    page_number: number | null;
    content: string;
    documents: { id: string; title: string };
  }>;

  for (const ch of chunks) {
    const title = ch.documents?.title || "Document";
    evidenceBlocks.push(
      sanitizeUntrustedDocumentText(ch.content, {
        title,
        pageNumber: ch.page_number,
      })
    );
    citations.push({
      documentId: ch.document_id,
      title,
      pageNumber: ch.page_number,
      excerpt: ch.content.slice(0, 180),
    });
  }

  await logToolRun({
    supabase,
    ownerUserId,
    conversationId,
    toolName: "retrieve_document_passages",
    inputPayload: { documentId: documentId ?? null, termCount: searchTerms.length },
    resultCount: chunks.length,
  });
  toolRuns.push({ toolName: "retrieve_document_passages", resultCount: chunks.length });

  // 2. Client context
  if (clientId) {
    const { data: client } = await supabase
      .from("clients")
      .select("id, full_name, client_type, status")
      .eq("id", clientId)
      .eq("owner_user_id", ownerUserId)
      .maybeSingle();
    if (client) {
      evidenceBlocks.push(
        `[Authorized Client Record] Name: ${client.full_name} | Type: ${client.client_type} | Status: ${client.status}`
      );
      await logToolRun({
        supabase,
        ownerUserId,
        conversationId,
        toolName: "search_clients",
        inputPayload: { clientId },
        resultCount: 1,
      });
      toolRuns.push({ toolName: "search_clients", resultCount: 1 });
    }
  }

  // 3. Case context
  if (caseId) {
    const { data: caseRow } = await supabase
      .from("cases")
      .select("id, reference, court_case_number, case_type, court_name, status, opened_at")
      .eq("id", caseId)
      .eq("owner_user_id", ownerUserId)
      .maybeSingle();
    if (caseRow) {
      evidenceBlocks.push(
        `[Authorized Case Record] Ref: ${caseRow.reference} | Court#: ${caseRow.court_case_number ?? "N/A"} | Type: ${caseRow.case_type} | Court: ${caseRow.court_name ?? "N/A"} | Status: ${caseRow.status}`
      );
      await logToolRun({
        supabase,
        ownerUserId,
        conversationId,
        toolName: "search_cases",
        inputPayload: { caseId },
        resultCount: 1,
      });
      toolRuns.push({ toolName: "search_cases", resultCount: 1 });
    }
  }

  // 4. Tasks & Appointments summary for the lawyer
  const { data: tasks } = await supabase
    .from("tasks")
    .select("title, priority, status, due_at")
    .eq("owner_user_id", ownerUserId)
    .in("status", ["todo", "in_progress"])
    .order("due_at", { ascending: true, nullsFirst: false })
    .limit(5);

  if (tasks && tasks.length > 0) {
    evidenceBlocks.push(
      `[Authorized Pending Tasks]\n` +
        tasks
          .map((t) => `- ${t.title} (${t.priority}, ${t.status}, due: ${t.due_at ?? "none"})`)
          .join("\n")
    );
    await logToolRun({
      supabase,
      ownerUserId,
      conversationId,
      toolName: "search_tasks_appointments",
      inputPayload: { limit: 5 },
      resultCount: tasks.length,
    });
    toolRuns.push({ toolName: "search_tasks_appointments", resultCount: tasks.length });
  }

  return { evidenceBlocks, citations, toolRuns };
}
