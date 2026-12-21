"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import { taskCreateSchema, taskStatusSchema } from "./schemas";

export async function createTaskAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = taskCreateSchema.safeParse({
    locale: formData.get("locale"),
    title: formData.get("title"),
    description: formData.get("description"),
    caseId: formData.get("caseId"),
    clientId: formData.get("clientId"),
    priority: formData.get("priority") || "medium",
    status: formData.get("status") || "todo",
    dueAt: formData.get("dueAt"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Veuillez vérifier les informations de la tâche."
          : "يرجى التحقق من بيانات المهمة.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase.from("tasks").insert({
    owner_user_id: auth.user.id,
    title: parsed.data.title,
    description: parsed.data.description || null,
    case_id: parsed.data.caseId || null,
    client_id: parsed.data.clientId || null,
    priority: parsed.data.priority,
    status: parsed.data.status,
    due_at: parsed.data.dueAt ? new Date(parsed.data.dueAt).toISOString() : null,
  });

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath(`/${parsed.data.locale}/tasks`);
  revalidatePath(`/${parsed.data.locale}/calendar`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Tâche ajoutée avec succès."
        : "تمت إضافة المهمة بنجاح.",
  };
}

export async function updateTaskStatusAction(formData: FormData): Promise<void> {
  const parsed = taskStatusSchema.safeParse({
    id: formData.get("id"),
    locale: formData.get("locale"),
    status: formData.get("status"),
  });
  if (!parsed.success) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("tasks")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .eq("owner_user_id", auth.user.id);

  revalidatePath(`/${parsed.data.locale}/tasks`);
  revalidatePath(`/${parsed.data.locale}/calendar`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
}

export async function deleteTaskAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  if (!id) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("tasks")
    .delete()
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  revalidatePath(`/${locale}/tasks`);
  revalidatePath(`/${locale}/calendar`);
  revalidatePath(`/${locale}/dashboard`);
}
