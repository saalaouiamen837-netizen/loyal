import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuditLogRow {
  id: string;
  owner_user_id: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export async function listAuditLogs(limit = 100): Promise<AuditLogRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("audit_logs")
    .select("id, owner_user_id, action, resource_type, resource_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []) as AuditLogRow[];
}
