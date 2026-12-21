"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import {
  buildOwnerStoragePath,
  isValidOwnerStoragePath,
  validateUploadedBuffer,
} from "./validation";
import { extractDocumentText } from "./extractor";

const uploadMetaSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  category: z.enum(["general", "contract", "pleading", "evidence", "judgment", "correspondence"]),
  clientId: z.string().uuid().optional().or(z.literal("")),
  caseId: z.string().uuid().optional().or(z.literal("")),
});

function formatUploadError(code: string, locale: string): string {
  const isFr = locale === "fr";
  switch (code) {
    case "empty":
      return isFr ? "Le fichier est vide." : "الملف فارغ.";
    case "oversized":
      return isFr
        ? "Le fichier dépasse la limite de 50 Mo."
        : "يتجاوز الملف الحد الأقصى المسموح به (50 ميغابايت).";
    case "unsupported_mime":
      return isFr
        ? "Format de fichier non pris en charge."
        : "صيغة الملف غير مدعومة.";
    case "mime_mismatch":
      return isFr
        ? "Le contenu du fichier ne correspond pas à son type déclaré."
        : "محتوى الملف لا يطابق نوعه المصرّح به.";
    default:
      return isFr ? "Échec du téléversement." : "تعذّر رفع الملف.";
  }
}

export async function uploadDocumentAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return {
      status: "error",
      message: locale === "fr" ? "Aucun fichier sélectionné." : "لم يتم اختيار أي ملف.",
    };
  }

  const parsed = uploadMetaSchema.safeParse({
    locale,
    title: formData.get("title"),
    description: formData.get("description"),
    category: formData.get("category") || "general",
    clientId: formData.get("clientId"),
    caseId: formData.get("caseId"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        locale === "fr"
          ? "Veuillez vérifier le titre et les métadonnées du document."
          : "يرجى التحقق من عنوان الوثيقة وبياناتها.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateUploadedBuffer({
    buffer,
    claimedMime: file.type,
    filename: file.name,
  });

  if (!validation.ok) {
    return {
      status: "error",
      message: formatUploadError(validation.errorCode, locale),
    };
  }

  // Duplicate detection by SHA-256 hash within owner's documents
  const { data: existingDup } = await auth.supabase
    .from("document_versions")
    .select("id")
    .eq("owner_user_id", auth.user.id)
    .eq("sha256_hash", validation.sha256)
    .limit(1)
    .maybeSingle();

  if (existingDup) {
    return {
      status: "error",
      message:
        locale === "fr"
          ? "Ce fichier exact existe déjà dans votre bibliothèque."
          : "هذا الملف موجود مسبقاً في مكتبة الوثائق (تم رصد تطابق SHA-256).",
    };
  }

  const documentId = crypto.randomUUID();
  const storagePath = buildOwnerStoragePath({
    ownerUserId: auth.user.id,
    documentId,
    versionNumber: 1,
    filename: validation.safeFilename,
  });

  const { error: storageError } = await auth.supabase.storage
    .from("legal-documents")
    .upload(storagePath, buffer, {
      contentType: validation.detectedMime,
      upsert: false,
    });

  if (storageError) {
    return { status: "error", message: storageError.message };
  }

  const extraction = await extractDocumentText({
    buffer,
    mimeType: validation.detectedMime,
  });

  const { error: docError } = await auth.supabase.from("documents").insert({
    id: documentId,
    owner_user_id: auth.user.id,
    client_id: parsed.data.clientId || null,
    case_id: parsed.data.caseId || null,
    title: parsed.data.title,
    description: parsed.data.description || null,
    category: parsed.data.category,
    mime_type: validation.detectedMime,
    processing_status: extraction.processingStatus,
    ocr_status: extraction.ocrStatus,
    processing_error: extraction.errorMessage ?? null,
    searchable_text: extraction.extractedText || null,
  });

  if (docError) {
    await auth.supabase.storage.from("legal-documents").remove([storagePath]);
    return { status: "error", message: docError.message };
  }

  const { data: versionRow, error: verError } = await auth.supabase
    .from("document_versions")
    .insert({
      owner_user_id: auth.user.id,
      document_id: documentId,
      version_number: 1,
      storage_path: storagePath,
      original_filename: validation.safeFilename,
      mime_type: validation.detectedMime,
      size_bytes: buffer.length,
      sha256_hash: validation.sha256,
      extracted_text: extraction.extractedText || null,
      ocr_status:
        extraction.ocrStatus === "not_required" || extraction.ocrStatus === "unsupported"
          ? "completed"
          : extraction.ocrStatus,
      processing_error: extraction.errorMessage ?? null,
      page_count: extraction.pageCount,
    })
    .select("id")
    .single();

  if (!verError && versionRow) {
    await auth.supabase
      .from("documents")
      .update({ current_version_id: versionRow.id })
      .eq("id", documentId)
      .eq("owner_user_id", auth.user.id);

    if (extraction.chunks.length > 0) {
      await auth.supabase.from("document_chunks").insert(
        extraction.chunks.map((c) => ({
          owner_user_id: auth.user.id,
          document_id: documentId,
          version_id: versionRow.id,
          chunk_index: c.chunkIndex,
          page_number: c.pageNumber,
          content: c.content,
          metadata: { category: parsed.data.category },
        }))
      );
    }
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "document.uploaded",
    resource_type: "document",
    resource_id: documentId,
    metadata: { mime: validation.detectedMime, sizeBytes: buffer.length },
  });

  revalidatePath(`/${locale}/documents`);
  return {
    status: "success",
    message:
      locale === "fr"
        ? "Document téléversé et traité."
        : "تم رفع الوثيقة ومعالجتها بنجاح.",
  };
}

export async function uploadNewVersionAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const documentId = String(formData.get("documentId") || "");
  const file = formData.get("file");

  if (!z.string().uuid().safeParse(documentId).success || !(file instanceof File)) {
    return {
      status: "error",
      message: locale === "fr" ? "Document ou fichier invalide." : "الوثيقة أو الملف غير صالح.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  // Verify document ownership BEFORE uploading to storage to prevent orphaned files
  const { data: parentDoc } = await auth.supabase
    .from("documents")
    .select("id")
    .eq("id", documentId)
    .eq("owner_user_id", auth.user.id)
    .maybeSingle();

  if (!parentDoc) {
    return {
      status: "error",
      message: locale === "fr" ? "Document introuvable." : "الوثيقة غير موجودة.",
    };
  }

  const { data: latest } = await auth.supabase
    .from("document_versions")
    .select("version_number")
    .eq("document_id", documentId)
    .eq("owner_user_id", auth.user.id)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (latest?.version_number ?? 0) + 1;
  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateUploadedBuffer({
    buffer,
    claimedMime: file.type,
    filename: file.name,
  });

  if (!validation.ok) {
    return {
      status: "error",
      message: formatUploadError(validation.errorCode, locale),
    };
  }

  const storagePath = buildOwnerStoragePath({
    ownerUserId: auth.user.id,
    documentId,
    versionNumber: nextVersion,
    filename: validation.safeFilename,
  });

  const { error: storageError } = await auth.supabase.storage
    .from("legal-documents")
    .upload(storagePath, buffer, {
      contentType: validation.detectedMime,
      upsert: false,
    });

  if (storageError) {
    return { status: "error", message: storageError.message };
  }

  const extraction = await extractDocumentText({
    buffer,
    mimeType: validation.detectedMime,
  });

  const { data: versionRow, error: verError } = await auth.supabase
    .from("document_versions")
    .insert({
      owner_user_id: auth.user.id,
      document_id: documentId,
      version_number: nextVersion,
      storage_path: storagePath,
      original_filename: validation.safeFilename,
      mime_type: validation.detectedMime,
      size_bytes: buffer.length,
      sha256_hash: validation.sha256,
      extracted_text: extraction.extractedText || null,
      ocr_status:
        extraction.ocrStatus === "not_required" || extraction.ocrStatus === "unsupported"
          ? "completed"
          : extraction.ocrStatus,
      processing_error: extraction.errorMessage ?? null,
      page_count: extraction.pageCount,
    })
    .select("id")
    .single();

  if (verError || !versionRow) {
    await auth.supabase.storage.from("legal-documents").remove([storagePath]);
    return { status: "error", message: verError?.message ?? "Version insert failed." };
  }

  await auth.supabase
    .from("documents")
    .update({
      current_version_id: versionRow.id,
      mime_type: validation.detectedMime,
      processing_status: extraction.processingStatus,
      ocr_status: extraction.ocrStatus,
      processing_error: extraction.errorMessage ?? null,
      searchable_text: extraction.extractedText || null,
    })
    .eq("id", documentId)
    .eq("owner_user_id", auth.user.id);

  if (extraction.chunks.length > 0) {
    await auth.supabase.from("document_chunks").insert(
      extraction.chunks.map((c) => ({
        owner_user_id: auth.user.id,
        document_id: documentId,
        version_id: versionRow.id,
        chunk_index: c.chunkIndex,
        page_number: c.pageNumber,
        content: c.content,
      }))
    );
  }

  revalidatePath(`/${locale}/documents/${documentId}`);
  revalidatePath(`/${locale}/documents`);
  return {
    status: "success",
    message:
      locale === "fr"
        ? `Version ${nextVersion} ajoutée.`
        : `تمت إضافة النسخة رقم ${nextVersion}.`,
  };
}

export async function retryDocumentProcessingAction(formData: FormData): Promise<void> {
  const documentId = String(formData.get("documentId") || "");
  const locale = String(formData.get("locale") || "ar");
  if (!documentId) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  const { data: doc } = await auth.supabase
    .from("documents")
    .select("id, current_version_id")
    .eq("id", documentId)
    .eq("owner_user_id", auth.user.id)
    .maybeSingle();

  if (!doc?.current_version_id) return;

  const { data: version } = await auth.supabase
    .from("document_versions")
    .select("id, storage_path, mime_type")
    .eq("id", doc.current_version_id)
    .eq("owner_user_id", auth.user.id)
    .maybeSingle();

  if (!version || !isValidOwnerStoragePath(version.storage_path, auth.user.id)) {
    return;
  }

  const { data: fileBlob, error: dlErr } = await auth.supabase.storage
    .from("legal-documents")
    .download(version.storage_path);

  if (dlErr || !fileBlob) return;

  await auth.supabase
    .from("documents")
    .update({ processing_status: "processing", ocr_status: "processing" })
    .eq("id", documentId)
    .eq("owner_user_id", auth.user.id);

  const buffer = Buffer.from(await fileBlob.arrayBuffer());
  const extraction = await extractDocumentText({
    buffer,
    mimeType: version.mime_type,
  });

  await auth.supabase
    .from("documents")
    .update({
      processing_status: extraction.processingStatus,
      ocr_status: extraction.ocrStatus,
      processing_error: extraction.errorMessage ?? null,
      searchable_text: extraction.extractedText || null,
    })
    .eq("id", documentId)
    .eq("owner_user_id", auth.user.id);

  await auth.supabase
    .from("document_versions")
    .update({
      extracted_text: extraction.extractedText || null,
      ocr_status:
        extraction.ocrStatus === "not_required" || extraction.ocrStatus === "unsupported"
          ? "completed"
          : extraction.ocrStatus,
      processing_error: extraction.errorMessage ?? null,
      page_count: extraction.pageCount,
    })
    .eq("id", version.id)
    .eq("owner_user_id", auth.user.id);

  await auth.supabase
    .from("document_chunks")
    .delete()
    .eq("version_id", version.id)
    .eq("owner_user_id", auth.user.id);

  if (extraction.chunks.length > 0) {
    await auth.supabase.from("document_chunks").insert(
      extraction.chunks.map((c) => ({
        owner_user_id: auth.user.id,
        document_id: documentId,
        version_id: version.id,
        chunk_index: c.chunkIndex,
        page_number: c.pageNumber,
        content: c.content,
      }))
    );
  }

  revalidatePath(`/${locale}/documents/${documentId}`);
}

export async function deleteDocumentAction(formData: FormData): Promise<void> {
  const documentId = String(formData.get("documentId") || "");
  const locale = String(formData.get("locale") || "ar");
  if (!documentId) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  const { data: versions } = await auth.supabase
    .from("document_versions")
    .select("storage_path")
    .eq("document_id", documentId)
    .eq("owner_user_id", auth.user.id);

  const safePaths = (versions ?? [])
    .map((v) => v.storage_path)
    .filter((p) => isValidOwnerStoragePath(p, auth.user.id));

  if (safePaths.length > 0) {
    const { error: storageRemoveErr } = await auth.supabase.storage
      .from("legal-documents")
      .remove(safePaths);

    // Abort DB deletion if storage deletion fails so no orphaned files remain
    if (storageRemoveErr) {
      await auth.supabase
        .from("documents")
        .update({
          processing_error: `Storage cleanup failed: ${storageRemoveErr.message}`,
        })
        .eq("id", documentId)
        .eq("owner_user_id", auth.user.id);
      return;
    }
  }

  await auth.supabase
    .from("documents")
    .delete()
    .eq("id", documentId)
    .eq("owner_user_id", auth.user.id);

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "document.deleted",
    resource_type: "document",
    resource_id: documentId,
  });

  revalidatePath(`/${locale}/documents`);
}
