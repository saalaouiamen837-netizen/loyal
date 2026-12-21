import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/server/auth/require-user";
import { isValidOwnerStoragePath } from "@/server/documents/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
  }
  const { searchParams } = new URL(request.url);
  const versionId = searchParams.get("versionId");

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: doc } = await auth.supabase
    .from("documents")
    .select("id, current_version_id")
    .eq("id", id)
    .eq("owner_user_id", auth.user.id)
    .maybeSingle();

  if (!doc) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const targetVersionId = versionId || doc.current_version_id;
  if (!targetVersionId) {
    return NextResponse.json({ error: "No version available" }, { status: 404 });
  }

  const { data: version } = await auth.supabase
    .from("document_versions")
    .select("storage_path, original_filename")
    .eq("id", targetVersionId)
    .eq("document_id", id)
    .eq("owner_user_id", auth.user.id)
    .maybeSingle();

  if (!version || !isValidOwnerStoragePath(version.storage_path, auth.user.id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: signed, error } = await auth.supabase.storage
    .from("legal-documents")
    .createSignedUrl(version.storage_path, 60, {
      download: version.original_filename,
    });

  if (error || !signed?.signedUrl) {
    return NextResponse.json({ error: "Failed to generate URL" }, { status: 500 });
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "document.downloaded",
    resource_type: "document",
    resource_id: id,
    metadata: { versionId: targetVersionId },
  });

  return NextResponse.redirect(signed.signedUrl);
}
