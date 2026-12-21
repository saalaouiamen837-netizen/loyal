"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import {
  clientArchiveSchema,
  clientCreateSchema,
  clientUpdateSchema,
} from "./schemas";

export async function createClientAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = clientCreateSchema.safeParse({
    locale: formData.get("locale"),
    clientType: formData.get("clientType"),
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    nationalIdOrRc: formData.get("nationalIdOrRc"),
    address: formData.get("address"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Veuillez vérifier les informations du client."
          : "يرجى التحقق من صحة بيانات الموكل.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("clients")
    .insert({
      owner_user_id: auth.user.id,
      client_type: parsed.data.clientType,
      full_name: parsed.data.fullName,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      national_id_or_rc: parsed.data.nationalIdOrRc || null,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
      status: "active",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: error?.message ?? "Insert failed." };
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "client.created",
    resource_type: "client",
    resource_id: data.id,
  });

  revalidatePath(`/${parsed.data.locale}/clients`);
  revalidatePath(`/${parsed.data.locale}/dashboard`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Client enregistré avec succès."
        : "تم حفظ الموكل بنجاح.",
  };
}

export async function updateClientAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = clientUpdateSchema.safeParse({
    id: formData.get("id"),
    locale: formData.get("locale"),
    clientType: formData.get("clientType"),
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    nationalIdOrRc: formData.get("nationalIdOrRc"),
    address: formData.get("address"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Données client invalides."
          : "بيانات الموكل غير صالحة.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { error } = await auth.supabase
    .from("clients")
    .update({
      client_type: parsed.data.clientType,
      full_name: parsed.data.fullName,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      national_id_or_rc: parsed.data.nationalIdOrRc || null,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
    })
    .eq("id", parsed.data.id)
    .eq("owner_user_id", auth.user.id);

  if (error) {
    return { status: "error", message: error.message };
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "client.updated",
    resource_type: "client",
    resource_id: parsed.data.id,
  });

  revalidatePath(`/${parsed.data.locale}/clients`);
  revalidatePath(`/${parsed.data.locale}/clients/${parsed.data.id}`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Client mis à jour."
        : "تم تحديث بيانات الموكل.",
  };
}

export async function toggleClientArchiveAction(
  formData: FormData
): Promise<void> {
  const parsed = clientArchiveSchema.safeParse({
    id: formData.get("id"),
    locale: formData.get("locale"),
    status: formData.get("status"),
  });
  if (!parsed.success) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("clients")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .eq("owner_user_id", auth.user.id);

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action:
      parsed.data.status === "archived"
        ? "client.archived"
        : "client.restored",
    resource_type: "client",
    resource_id: parsed.data.id,
  });

  revalidatePath(`/${parsed.data.locale}/clients`);
  revalidatePath(`/${parsed.data.locale}/clients/${parsed.data.id}`);
}
