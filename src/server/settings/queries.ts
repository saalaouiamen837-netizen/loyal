import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface ProfileSettings {
  id: string;
  full_name: string;
  professional_title: string | null;
  email: string | null;
  phone: string | null;
  bar_registration_number: string | null;
  office_address: string | null;
  preferred_locale: "ar" | "fr";
  avatar_storage_path: string | null;
}

export interface WorkspaceSettingsRow {
  owner_user_id: string;
  office_name: string;
  office_address: string | null;
  office_phone: string | null;
  office_email: string | null;
  office_website: string | null;
  office_logo_path: string | null;
  timezone: string;
  date_format: "DD/MM/YYYY" | "YYYY-MM-DD";
  number_format: "fr-TN" | "ar-TN";
  invoice_prefix: string;
  invoice_next_seq: number;
  default_payment_terms: number;
  show_office_on_invoices: boolean;
  show_logo_on_invoices: boolean;
  default_currency: string;
  tax_enabled: boolean;
  tax_label: string | null;
  tax_rate_percent: number;
  notification_prefs: {
    appointments: boolean;
    deadlines: boolean;
    overdue_invoices: boolean;
    payments: boolean;
    document_processing: boolean;
    email_enabled: boolean;
  };
  ai_prefs: {
    preferred_provider: string;
    allow_external_free: boolean;
    response_language: "ar" | "fr";
    hourly_limit: number;
    daily_limit: number;
  };
}

export async function getWorkspaceSettings() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profRes, wsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("workspace_settings")
      .select("*")
      .eq("owner_user_id", user.id)
      .maybeSingle(),
  ]);

  const profile = (profRes.data ?? {
    id: user.id,
    full_name: "",
    professional_title: null,
    email: user.email ?? null,
    phone: null,
    bar_registration_number: null,
    office_address: null,
    preferred_locale: "ar",
    avatar_storage_path: null,
  }) as ProfileSettings;

  const settings = (wsRes.data ?? {
    owner_user_id: user.id,
    office_name: "",
    office_address: null,
    office_phone: null,
    office_email: null,
    office_website: null,
    office_logo_path: null,
    timezone: "Africa/Tunis",
    date_format: "DD/MM/YYYY",
    number_format: "fr-TN",
    invoice_prefix: "FAC",
    invoice_next_seq: 1,
    default_payment_terms: 30,
    show_office_on_invoices: true,
    show_logo_on_invoices: true,
    default_currency: "TND",
    tax_enabled: false,
    tax_label: null,
    tax_rate_percent: 0,
    notification_prefs: {
      appointments: true,
      deadlines: true,
      overdue_invoices: true,
      payments: true,
      document_processing: true,
      email_enabled: false,
    },
    ai_prefs: {
      preferred_provider: "local_ollama",
      allow_external_free: false,
      response_language: "ar",
      hourly_limit: 30,
      daily_limit: 200,
    },
  }) as WorkspaceSettingsRow;

  return { profile, settings };
}
