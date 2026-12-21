import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AiConversationRow {
  id: string;
  client_id: string | null;
  case_id: string | null;
  document_id: string | null;
  title: string;
  updated_at: string;
}

export interface AiMessageRow {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations: Array<{
    documentId: string;
    title: string;
    pageNumber: number | null;
    excerpt: string;
  }>;
  provider_name: string | null;
  model_name: string | null;
  tool_runs: Array<{ toolName: string; resultCount: number }>;
  created_at: string;
}

export interface ApprovalRequestRow {
  id: string;
  conversation_id: string | null;
  case_id: string | null;
  action_type: string;
  payload: Record<string, unknown>;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export async function listAiConversations(): Promise<AiConversationRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("ai_conversations")
    .select("*")
    .order("updated_at", { ascending: false });

  return (data ?? []) as AiConversationRow[];
}

export async function getConversationMessages(
  conversationId: string
): Promise<AiMessageRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("ai_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  return (data ?? []) as AiMessageRow[];
}

export async function listPendingApprovals(): Promise<ApprovalRequestRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("approval_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);

  return (data ?? []) as ApprovalRequestRow[];
}
