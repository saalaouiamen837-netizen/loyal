"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import { detectMimeFromBuffer, sanitizeFilename } from "@/server/documents/validation";

const IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

async function uploadPrivateWorkspaceImage(params: {
  supabase: NonNullable<Awaited<ReturnType<typeof import("@/lib/supabase/server").createSupabaseServerClient>>>;
  userId: string;
  folder: "avatar" | "logo";
  file: File;
}): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const buf = Buffer.from(await params.file.arrayBuffer());
  if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
    return { ok: false, error: "Image must be between 1 byte and 5 MiB." };
  }
  const detected = detectMimeFromBuffer(buf);
  if (!detected || !IMAGE_MIMES.has(detected)) {
    return { ok: false, error: "Only PNG, JPEG, or WEBP images are allowed." };
  }
  const safeName = sanitizeFilename(params.file.name);
  const storagePath = `${params.userId}/${params.folder}/${Date.now()}-${safeName}`;
  const { error } = await params.supabase.storage
    .from("workspace-assets")
    .upload(storagePath, buf, { contentType: detected, upsert: true });

  if (error) return { ok: false, error: error.message };
  return { ok: true, path: storagePath };
}

export async function updateProfileSettingsAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const schema = z.object({
    fullName: z.string().trim().min(2).max(160),
    professionalTitle: z.string().trim().max(120).optional().or(z.literal("")),
    email: z.string().trim().email().optional().or(z.literal("")),
    phone: z.string().trim().max(40).optional().or(z.literal("")),
    barNumber: z.string().trim().max(60).optional().or(z.literal("")),
    preferredLocale: z.enum(["ar", "fr"]),
  });

  const parsed = schema.safeParse({
    fullName: formData.get("fullName"),
    professionalTitle: formData.get("professionalTitle"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    barNumber: formData.get("barNumber"),
    preferredLocale: formData.get("preferredLocale") || "ar",
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid profile fields." };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { status: "error", message: auth.error };

  let avatarPath: string | undefined;
  const avatarFile = formData.get("avatar");
  if (avatarFile instanceof File && avatarFile.size > 0) {
    const up = await uploadPrivateWorkspaceImage({
      supabase: auth.supabase,
      userId: auth.user.id,
      folder: "avatar",
      file: avatarFile,
    });
    if (!up.ok) return { status: "error", message: up.error };
    avatarPath = up.path;
  }

  const updatePayload: Record<string, unknown> = {
    full_name: parsed.data.fullName,
    professional_title: parsed.data.professionalTitle || null,
    email: parsed.data.email || null,
    phone: parsed.data.phone || null,
    bar_registration_number: parsed.data.barNumber || null,
    preferred_locale: parsed.data.preferredLocale,
  };
  if (avatarPath) updatePayload.avatar_storage_path = avatarPath;

  const { error } = await auth.supabase
    .from("profiles")
    .upsert({ id: auth.user.id, ...updatePayload }, { onConflict: "id" });

  if (error) return { status: "error", message: error.message };

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "settings.profile_updated",
    resource_type: "profile",
    resource_id: auth.user.id,
  });

  revalidatePath(`/${locale}/settings/profile`);
  return {
    status: "success",
    message: locale === "fr" ? "Profil enregistré." : "تم حفظ الملف الشخصي.",
  };
}

export async function updateOfficeSettingsAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const schema = z.object({
    officeName: z.string().trim().min(2).max(160),
    officeAddress: z.string().trim().max(300).optional().or(z.literal("")),
    officePhone: z.string().trim().max(40).optional().or(z.literal("")),
    officeEmail: z.string().trim().email().optional().or(z.literal("")),
    officeWebsite: z.string().trim().max(200).optional().or(z.literal("")),
  });

  const parsed = schema.safeParse({
    officeName: formData.get("officeName"),
    officeAddress: formData.get("officeAddress"),
    officePhone: formData.get("officePhone"),
    officeEmail: formData.get("officeEmail"),
    officeWebsite: formData.get("officeWebsite"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid office settings." };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { status: "error", message: auth.error };

  let logoPath: string | undefined;
  const logoFile = formData.get("logo");
  if (logoFile instanceof File && logoFile.size > 0) {
    const up = await uploadPrivateWorkspaceImage({
      supabase: auth.supabase,
      userId: auth.user.id,
      folder: "logo",
      file: logoFile,
    });
    if (!up.ok) return { status: "error", message: up.error };
    logoPath = up.path;
  }

  const payload: Record<string, unknown> = {
    owner_user_id: auth.user.id,
    office_name: parsed.data.officeName,
    office_address: parsed.data.officeAddress || null,
    office_phone: parsed.data.officePhone || null,
    office_email: parsed.data.officeEmail || null,
    office_website: parsed.data.officeWebsite || null,
  };
  if (logoPath) payload.office_logo_path = logoPath;

  const { error } = await auth.supabase
    .from("workspace_settings")
    .upsert(payload, { onConflict: "owner_user_id" });

  if (error) return { status: "error", message: error.message };

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "settings.office_updated",
    resource_type: "workspace_settings",
  });

  revalidatePath(`/${locale}/settings/office`);
  return {
    status: "success",
    message: locale === "fr" ? "Cabinet mis à jour." : "تم حفظ بيانات المكتب.",
  };
}

export async function updateLocalizationSettingsAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const schema = z.object({
    preferredLocale: z.enum(["ar", "fr"]),
    timezone: z.string().trim().min(2).max(80),
    dateFormat: z.enum(["DD/MM/YYYY", "YYYY-MM-DD"]),
    numberFormat: z.enum(["fr-TN", "ar-TN"]),
  });

  const parsed = schema.safeParse({
    preferredLocale: formData.get("preferredLocale"),
    timezone: formData.get("timezone") || "Africa/Tunis",
    dateFormat: formData.get("dateFormat") || "DD/MM/YYYY",
    numberFormat: formData.get("numberFormat") || "fr-TN",
  });

  if (!parsed.success) return { status: "error", message: "Invalid localization." };

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { status: "error", message: auth.error };

  await auth.supabase
    .from("profiles")
    .upsert({ id: auth.user.id, preferred_locale: parsed.data.preferredLocale });

  const { error } = await auth.supabase.from("workspace_settings").upsert(
    {
      owner_user_id: auth.user.id,
      timezone: parsed.data.timezone,
      date_format: parsed.data.dateFormat,
      number_format: parsed.data.numberFormat,
    },
    { onConflict: "owner_user_id" }
  );

  if (error) return { status: "error", message: error.message };
  revalidatePath(`/${locale}/settings/localization`);
  return {
    status: "success",
    message: locale === "fr" ? "Préférences régionales enregistrées." : "تم حفظ إعدادات اللغة والتوقيت.",
  };
}

export async function updateInvoiceSettingsAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const schema = z.object({
    invoicePrefix: z.string().trim().min(1).max(16),
    invoiceNextSeq: z.coerce.number().int().min(1).max(999999),
    defaultPaymentTerms: z.coerce.number().int().min(0).max(365),
    showOfficeOnInvoices: z.boolean(),
    showLogoOnInvoices: z.boolean(),
    taxEnabled: z.boolean(),
    taxLabel: z.string().trim().max(40).optional().or(z.literal("")),
    taxRatePercent: z.coerce.number().min(0).max(100),
  });

  const parsed = schema.safeParse({
    invoicePrefix: formData.get("invoicePrefix"),
    invoiceNextSeq: formData.get("invoiceNextSeq"),
    defaultPaymentTerms: formData.get("defaultPaymentTerms"),
    showOfficeOnInvoices: formData.get("showOfficeOnInvoices") === "on",
    showLogoOnInvoices: formData.get("showLogoOnInvoices") === "on",
    taxEnabled: formData.get("taxEnabled") === "on",
    taxLabel: formData.get("taxLabel"),
    taxRatePercent: formData.get("taxRatePercent") || 0,
  });

  if (!parsed.success) return { status: "error", message: "Invalid invoice settings." };

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { status: "error", message: auth.error };

  const { error } = await auth.supabase.from("workspace_settings").upsert(
    {
      owner_user_id: auth.user.id,
      invoice_prefix: parsed.data.invoicePrefix,
      invoice_next_seq: parsed.data.invoiceNextSeq,
      default_payment_terms: parsed.data.defaultPaymentTerms,
      show_office_on_invoices: parsed.data.showOfficeOnInvoices,
      show_logo_on_invoices: parsed.data.showLogoOnInvoices,
      default_currency: "TND",
      tax_enabled: parsed.data.taxEnabled,
      tax_label: parsed.data.taxLabel || null,
      tax_rate_percent: parsed.data.taxEnabled ? parsed.data.taxRatePercent : 0,
    },
    { onConflict: "owner_user_id" }
  );

  if (error) return { status: "error", message: error.message };

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "settings.invoices_updated",
    resource_type: "workspace_settings",
  });

  revalidatePath(`/${locale}/settings/invoices`);
  return {
    status: "success",
    message: locale === "fr" ? "Paramètres de facturation enregistrés." : "تم حفظ إعدادات الفوترة.",
  };
}

export async function updateNotificationPrefsAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { status: "error", message: auth.error };

  const notification_prefs = {
    appointments: formData.get("appointments") === "on",
    deadlines: formData.get("deadlines") === "on",
    overdue_invoices: formData.get("overdue_invoices") === "on",
    payments: formData.get("payments") === "on",
    document_processing: formData.get("document_processing") === "on",
    email_enabled: formData.get("email_enabled") === "on",
  };

  const { error } = await auth.supabase.from("workspace_settings").upsert(
    { owner_user_id: auth.user.id, notification_prefs },
    { onConflict: "owner_user_id" }
  );

  if (error) return { status: "error", message: error.message };
  revalidatePath(`/${locale}/settings/notifications`);
  return {
    status: "success",
    message: locale === "fr" ? "Préférences de notifications enregistrées." : "تم حفظ تفضيلات الإشعارات.",
  };
}

export async function updateAiPrefsAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { status: "error", message: auth.error };

  const ai_prefs = {
    preferred_provider: String(formData.get("preferred_provider") || "local_ollama"),
    allow_external_free: formData.get("allow_external_free") === "on",
    response_language: formData.get("response_language") === "fr" ? "fr" : "ar",
    hourly_limit: Math.min(100, Math.max(1, Number(formData.get("hourly_limit") || 30))),
    daily_limit: Math.min(500, Math.max(1, Number(formData.get("daily_limit") || 200))),
  };

  const { error } = await auth.supabase.from("workspace_settings").upsert(
    { owner_user_id: auth.user.id, ai_prefs },
    { onConflict: "owner_user_id" }
  );

  if (error) return { status: "error", message: error.message };

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "settings.ai_updated",
    resource_type: "workspace_settings",
  });

  revalidatePath(`/${locale}/settings/ai`);
  return {
    status: "success",
    message: locale === "fr" ? "Préférences IA enregistrées." : "تم حفظ تفضيلات الذكاء الاصطناعي.",
  };
}
