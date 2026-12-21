import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface TaskRow {
  id: string;
  case_id: string | null;
  client_id: string | null;
  title: string;
  description: string | null;
  due_at: string | null;
  priority: "low" | "medium" | "high" | "urgent";
  status: "todo" | "in_progress" | "done" | "cancelled";
  created_at: string;
  cases?: { reference: string } | null;
  clients?: { full_name: string } | null;
}

export async function listTasks(params?: {
  status?: string;
  priority?: string;
}): Promise<TaskRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let q = supabase
    .from("tasks")
    .select("*, cases(reference), clients(full_name)")
    .order("due_at", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (params?.status && params.status !== "all") {
    q = q.eq("status", params.status);
  }
  if (params?.priority && params.priority !== "all") {
    q = q.eq("priority", params.priority);
  }

  const { data, error } = await q;
  if (error || !data) return [];
  return data as TaskRow[];
}
