import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizePostgrestSearchTerm } from "@/lib/search-sanitize";
import { isValidOwnerStoragePath } from "./validation";

export interface DocumentRow {
  id: string;
  client_id: string | null;
  case_id: string | null;
  title: string;
  description: string | null;
  category: string;
  mime_type: string;
  current_version_id: string | null;
  processing_status: string;
  ocr_status: string;
  processing_error: string | null;
  searchable_text: string | null;
  created_at: string;
  updated_at: string;
  clients?: { full_name: string } | null;
  cases?: { reference: string } | null;
}

export interface DocumentVersionRow {
  id: string;
  document_id: string;
  version_number: number;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  extracted_text: string | null;
  ocr_status: string;
  processing_error: string | null;
  page_count: number | null;
  created_at: string;
}

export async function listDocuments(params?: {
  query?: string;
  category?: string;
  ocrStatus?: string;
}): Promise<DocumentRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let q = supabase
    .from("documents")
    .select("*, clients(full_name), cases(reference)")
    .order("updated_at", { ascending: false });

  if (params?.category && params.category !== "all") {
    q = q.eq("category", params.category);
  }
  if (params?.ocrStatus && params.ocrStatus !== "all") {
    q = q.eq("ocr_status", params.ocrStatus);
  }
  if (params?.query && params.query.trim().length > 0) {
    const clean = sanitizePostgrestSearchTerm(params.query);
    if (clean) {
      const term = `%${clean}%`;
      q = q.or(`title.ilike.${term},searchable_text.ilike.${term}`);
    }
  }

  const { data, error } = await q;
  if (error || !data) return [];
  return data as DocumentRow[];
}

export async function getDocumentDetail(
  documentId: string,
  requestedVersionId?: string
) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [docRes, versionsRes] = await Promise.all([
    supabase
      .from("documents")
      .select("*, clients(id, full_name), cases(id, reference)")
      .eq("id", documentId)
      .maybeSingle(),
    supabase
      .from("document_versions")
      .select("*")
      .eq("document_id", documentId)
      .order("version_number", { ascending: false }),
  ]);

  if (docRes.error || !docRes.data) return null;

  const doc = docRes.data as DocumentRow;
  const versions = (versionsRes.data ?? []) as DocumentVersionRow[];
  const activeVersion =
    versions.find((v) => v.id === requestedVersionId) ??
    versions.find((v) => v.id === doc.current_version_id) ??
    versions[0] ??
    null;

  let signedPreviewUrl: string | null = null;
  if (activeVersion && isValidOwnerStoragePath(activeVersion.storage_path, user.id)) {
    const { data: signed } = await supabase.storage
      .from("legal-documents")
      .createSignedUrl(activeVersion.storage_path, 120);
    signedPreviewUrl = signed?.signedUrl ?? null;
  }

  return {
    document: doc,
    versions,
    activeVersion,
    signedPreviewUrl,
  };
}
