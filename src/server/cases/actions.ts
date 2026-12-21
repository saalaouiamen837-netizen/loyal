"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import {
  caseCreateSchema,
  caseEventCreateSchema,
  caseUpdateSchema,
} from "./schemas";

export async function createCaseAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = caseCreateSchema.safeParse({
    locale: formData.get("locale"),
    clientId: formData.get("clientId"),
    reference: formData.get("reference"),
    courtCaseNumber: formData.get("courtCaseNumber"),
    caseType: formData.get("caseType"),
    courtName: formData.get("courtName"),
    status: formData.get("status") || "open",
    openedAt: formData.get("openedAt"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Veuillez vérifier les informations de l'affaire."
          : "يرجى التحقق من بيانات القضية.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("cases")
    .insert({
      owner_user_id: auth.user.id,
      client_id: parsed.data.clientId || null,
      reference: parsed.data.reference,
      court_case_number: parsed.data.courtCaseNumber || null,
      case_type: parsed.data.caseType,
      court_name: parsed.data.courtName || null,
      status: parsed.data.status,
      opened_at: parsed.data.openedAt || undefined,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: error?.message ?? "Insert failed." };
  }

  await auth.supabase.from("case_events").insert({
    owner_user_id: auth.user.id,
    case_id: data.id,
    event_type: "procedure",
    title:
      parsed.data.locale === "fr" ? "Ouverture du dossier" : "فتح ملف القضية",
  });

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "case.created",
    resource_type: "case",
    resource_id: data.id,
  });

  revalidatePath(`/${parsed.data.locale}/cases`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Affaire enregistrée avec succès."
        : "تم تسجيل القضية بنجاح.",
  };
}

export async function updateCaseAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = caseUpdateSchema.safeParse({
    id: formData.get("id"),
    locale: formData.get("locale"),
    clientId: formData.get("clientId"),
    reference: formData.get("reference"),
    courtCaseNumber: formData.get("courtCaseNumber"),
    caseType: formData.get("caseType"),
    courtName: formData.get("courtName"),
    status: formData.get("status"),
    openedAt: formData.get("openedAt"),
    closedAt: formData.get("closedAt"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Données de l'affaire invalides."
          : "بيانات القضية غير صالحة.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase
    .from("cases")
    .update({
      client_id: parsed.data.clientId || null,
      reference: parsed.data.reference,
      court_case_number: parsed.data.courtCaseNumber || null,
      case_type: parsed.data.caseType,
      court_name: parsed.data.courtName || null,
      status: parsed.data.status,
      opened_at: parsed.data.openedAt || undefined,
      closed_at: parsed.data.closedAt || null,
      notes: parsed.data.notes || null,
    })
    .eq("id", parsed.data.id)
    .eq("owner_user_id", auth.user.id);

  if (error) {
    return { status: "error", message: error.message };
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "case.updated",
    resource_type: "case",
    resource_id: parsed.data.id,
  });

  revalidatePath(`/${parsed.data.locale}/cases`);
  revalidatePath(`/${parsed.data.locale}/cases/${parsed.data.id}`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Affaire mise à jour."
        : "تم تحديث بيانات القضية.",
  };
}

export async function archiveCaseAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  const nextStatus = String(formData.get("status") || "archived");
  if (!id || !["open", "archived"].includes(nextStatus)) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("cases")
    .update({ status: nextStatus })
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  revalidatePath(`/${locale}/cases`);
  revalidatePath(`/${locale}/cases/${id}`);
  revalidatePath(`/${locale}/dashboard`);
}

export async function addCaseEventAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = caseEventCreateSchema.safeParse({
    locale: formData.get("locale"),
    caseId: formData.get("caseId"),
    eventType: formData.get("eventType"),
    title: formData.get("title"),
    eventDate: formData.get("eventDate"),
    courtRoom: formData.get("courtRoom"),
    outcome: formData.get("outcome"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Veuillez vérifier les détails de l'événement."
          : "يرجى التحقق من بيانات الجلسة أو الإجراء.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase.from("case_events").insert({
    owner_user_id: auth.user.id,
    case_id: parsed.data.caseId,
    event_type: parsed.data.eventType,
    title: parsed.data.title,
    event_date: new Date(parsed.data.eventDate).toISOString(),
    court_room: parsed.data.courtRoom || null,
    outcome: parsed.data.outcome || null,
    notes: parsed.data.notes || null,
  });

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath(`/${parsed.data.locale}/cases/${parsed.data.caseId}`);
  revalidatePath(`/${parsed.data.locale}/calendar`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Événement ajouté au dossier."
        : "تمت إضافة الحدث إلى سجل القضية.",
  };
}
