"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import { noteCreateSchema, noteUpdateSchema } from "./schemas";

export async function createNoteAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = noteCreateSchema.safeParse({
    locale: formData.get("locale"),
    clientId: formData.get("clientId"),
    caseId: formData.get("caseId"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Le contenu de la note est requis."
          : "محتوى الملاحظة مطلوب.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase.from("notes").insert({
    owner_user_id: auth.user.id,
    client_id: parsed.data.clientId || null,
    case_id: parsed.data.caseId || null,
    content: parsed.data.content,
  });

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath(`/${parsed.data.locale}/notes`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Note enregistrée."
        : "تم حفظ الملاحظة.",
  };
}

export async function updateNoteAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = noteUpdateSchema.safeParse({
    id: formData.get("id"),
    locale: formData.get("locale"),
    clientId: formData.get("clientId"),
    caseId: formData.get("caseId"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid note data." };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase
    .from("notes")
    .update({
      client_id: parsed.data.clientId || null,
      case_id: parsed.data.caseId || null,
      content: parsed.data.content,
    })
    .eq("id", parsed.data.id)
    .eq("owner_user_id", auth.user.id);

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath(`/${parsed.data.locale}/notes`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Note mise à jour."
        : "تم تحديث الملاحظة.",
  };
}

export async function deleteNoteAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  if (!id) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("notes")
    .delete()
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  revalidatePath(`/${locale}/notes`);
}
