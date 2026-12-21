import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface NoteRow {
  id: string;
  client_id: string | null;
  case_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  clients?: { full_name: string } | null;
  cases?: { reference: string } | null;
}

export async function listNotes(query?: string): Promise<NoteRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let q = supabase
    .from("notes")
    .select("*, clients(full_name), cases(reference)")
    .order("updated_at", { ascending: false });

  if (query && query.trim().length > 0) {
    q = q.ilike("content", `%${query.trim()}%`);
  }

  const { data, error } = await q;
  if (error || !data) return [];
  return data as NoteRow[];
}
