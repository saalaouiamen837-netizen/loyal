import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizePostgrestSearchTerm } from "@/lib/search-sanitize";

export interface ClientRow {
  id: string;
  client_type: "individual" | "company";
  full_name: string;
  email: string | null;
  phone: string | null;
  national_id_or_rc: string | null;
  address: string | null;
  notes: string | null;
  status: "active" | "archived";
  created_at: string;
  updated_at: string;
}

export async function listClients(params?: {
  query?: string;
  status?: "active" | "archived" | "all";
  clientType?: "individual" | "company" | "all";
}): Promise<ClientRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let q = supabase
    .from("clients")
    .select("*")
    .order("updated_at", { ascending: false });

  if (params?.status && params.status !== "all") {
    q = q.eq("status", params.status);
  }
  if (params?.clientType && params.clientType !== "all") {
    q = q.eq("client_type", params.clientType);
  }
  if (params?.query && params.query.trim().length > 0) {
    const clean = sanitizePostgrestSearchTerm(params.query);
    if (clean) {
      const term = `%${clean}%`;
      q = q.or(
        `full_name.ilike.${term},email.ilike.${term},phone.ilike.${term},national_id_or_rc.ilike.${term}`
      );
    }
  }

  const { data, error } = await q;
  if (error || !data) return [];
  return data as ClientRow[];
}

export async function getClientDetail(clientId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const [clientRes, casesRes, docsRes, notesRes] = await Promise.all([
    supabase.from("clients").select("*").eq("id", clientId).maybeSingle(),
    supabase
      .from("cases")
      .select("id, reference, case_type, court_name, status, opened_at")
      .eq("client_id", clientId)
      .order("opened_at", { ascending: false }),
    supabase
      .from("documents")
      .select("id, title, mime_type, created_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false }),
    supabase
      .from("notes")
      .select("id, content, created_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false }),
  ]);

  if (clientRes.error || !clientRes.data) return null;

  return {
    client: clientRes.data as ClientRow,
    cases: casesRes.data ?? [],
    documents: docsRes.data ?? [],
    notes: notesRes.data ?? [],
  };
}
