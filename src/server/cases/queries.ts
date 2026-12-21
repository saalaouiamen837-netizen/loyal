import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizePostgrestSearchTerm } from "@/lib/search-sanitize";

export interface CaseRow {
  id: string;
  client_id: string | null;
  reference: string;
  court_case_number: string | null;
  case_type: string;
  court_name: string | null;
  status: "open" | "pending" | "closed" | "archived";
  opened_at: string;
  closed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  clients?: { full_name: string } | null;
}

export interface CaseEventRow {
  id: string;
  case_id: string;
  event_type: string;
  title: string;
  event_date: string;
  court_room: string | null;
  outcome: string | null;
  notes: string | null;
  created_at: string;
}

export async function listCases(params?: {
  query?: string;
  status?: "open" | "pending" | "closed" | "archived" | "all";
}): Promise<CaseRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let q = supabase
    .from("cases")
    .select("*, clients(full_name)")
    .order("updated_at", { ascending: false });

  if (params?.status && params.status !== "all") {
    q = q.eq("status", params.status);
  }
  if (params?.query && params.query.trim().length > 0) {
    const clean = sanitizePostgrestSearchTerm(params.query);
    if (clean) {
      const term = `%${clean}%`;
      q = q.or(
        `reference.ilike.${term},court_case_number.ilike.${term},case_type.ilike.${term},court_name.ilike.${term}`
      );
    }
  }

  const { data, error } = await q;
  if (error || !data) return [];
  return data as CaseRow[];
}

export async function getCaseDetail(caseId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const [caseRes, eventsRes, tasksRes, notesRes] = await Promise.all([
    supabase
      .from("cases")
      .select("*, clients(id, full_name)")
      .eq("id", caseId)
      .maybeSingle(),
    supabase
      .from("case_events")
      .select("*")
      .eq("case_id", caseId)
      .order("event_date", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, title, status, priority, due_at")
      .eq("case_id", caseId)
      .order("due_at", { ascending: true }),
    supabase
      .from("notes")
      .select("id, content, created_at")
      .eq("case_id", caseId)
      .order("created_at", { ascending: false }),
  ]);

  if (caseRes.error || !caseRes.data) return null;

  return {
    caseRecord: caseRes.data as CaseRow & {
      clients?: { id: string; full_name: string } | null;
    },
    events: (eventsRes.data ?? []) as CaseEventRow[],
    tasks: tasksRes.data ?? [],
    notes: notesRes.data ?? [],
  };
}
