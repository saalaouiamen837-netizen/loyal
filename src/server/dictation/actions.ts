"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";

const saveDictationSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(2).max(50_000),
  clientId: z.string().uuid().optional().or(z.literal("")),
  caseId: z.string().uuid().optional().or(z.literal("")),
});

export async function saveDictationNoteAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const parsed = saveDictationSchema.safeParse({
    locale,
    title: formData.get("title"),
    content: formData.get("content"),
    clientId: formData.get("clientId"),
    caseId: formData.get("caseId"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        locale === "fr"
          ? "Le titre et le texte sont requis."
          : "العنوان والنص مطلوبان للحفظ.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const noteBody = `[${parsed.data.title}]\n\n${parsed.data.content}`;
  const { data, error } = await auth.supabase
    .from("notes")
    .insert({
      owner_user_id: auth.user.id,
      client_id: parsed.data.clientId || null,
      case_id: parsed.data.caseId || null,
      content: noteBody,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: error?.message ?? "Save failed." };
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "dictation.note_saved",
    resource_type: "note",
    resource_id: data.id,
  });

  revalidatePath(`/${locale}/notes`);
  return {
    status: "success",
    message:
      locale === "fr"
        ? "Texte enregistré dans vos notes privées."
        : "تم حفظ النص في ملاحظاتك الخاصة بنجاح.",
  };
}
