"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import { appointmentCreateSchema, appointmentUpdateSchema } from "./schemas";

export async function createAppointmentAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = appointmentCreateSchema.safeParse({
    locale: formData.get("locale"),
    title: formData.get("title"),
    appointmentType: formData.get("appointmentType"),
    caseId: formData.get("caseId"),
    clientId: formData.get("clientId"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    location: formData.get("location"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Veuillez vérifier les informations du rendez-vous."
          : "يرجى التحقق من بيانات الموعد.",
    };
  }

  const start = new Date(parsed.data.startsAt);
  const end = new Date(parsed.data.endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return {
      status: "error",
      message:
        parsed.data.locale === "fr"
          ? "La date de fin doit être postérieure à la date de début."
          : "يجب أن يكون وقت الانتهاء بعد وقت البداية.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase.from("appointments").insert({
    owner_user_id: auth.user.id,
    title: parsed.data.title,
    appointment_type: parsed.data.appointmentType,
    case_id: parsed.data.caseId || null,
    client_id: parsed.data.clientId || null,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    location: parsed.data.location || null,
    notes: parsed.data.notes || null,
  });

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath(`/${parsed.data.locale}/calendar`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Rendez-vous enregistré."
        : "تم حفظ الموعد بنجاح.",
  };
}

export async function updateAppointmentAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = appointmentUpdateSchema.safeParse({
    id: formData.get("id"),
    locale: formData.get("locale"),
    title: formData.get("title"),
    appointmentType: formData.get("appointmentType"),
    caseId: formData.get("caseId"),
    clientId: formData.get("clientId"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    location: formData.get("location"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid appointment data." };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase
    .from("appointments")
    .update({
      title: parsed.data.title,
      appointment_type: parsed.data.appointmentType,
      case_id: parsed.data.caseId || null,
      client_id: parsed.data.clientId || null,
      starts_at: new Date(parsed.data.startsAt).toISOString(),
      ends_at: new Date(parsed.data.endsAt).toISOString(),
      location: parsed.data.location || null,
      notes: parsed.data.notes || null,
    })
    .eq("id", parsed.data.id)
    .eq("owner_user_id", auth.user.id);

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath(`/${parsed.data.locale}/calendar`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Rendez-vous mis à jour."
        : "تم تحديث الموعد.",
  };
}

export async function deleteAppointmentAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  if (!id) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("appointments")
    .delete()
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  revalidatePath(`/${locale}/calendar`);
  revalidatePath(`/${locale}/dashboard`);
}
