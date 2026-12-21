import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";

export interface NotificationRow {
  id: string;
  channel: "in_app" | "email" | "whatsapp";
  title: string;
  body: string;
  read_at: string | null;
  link_url: string | null;
  delivery_status: string;
  resource_type: string | null;
  resource_id: string | null;
  created_at: string;
}

/**
 * Idempotent reminder generator for upcoming appointments, task deadlines,
 * overdue invoices, and failed document processing.
 * Relies on partial unique index idx_notifications_dedupe (owner_user_id, dedupe_key).
 */
export async function syncIdempotentNotifications(params: {
  supabase: SupabaseClient;
  ownerUserId: string;
  locale: Locale;
}): Promise<{ created: number }> {
  const { supabase, ownerUserId, locale } = params;
  const now = new Date();
  const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
  const today = now.toISOString().slice(0, 10);

  const [apptsRes, tasksRes, overdueRes, failedDocsRes] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, title, starts_at")
      .eq("owner_user_id", ownerUserId)
      .gte("starts_at", now.toISOString())
      .lte("starts_at", in48Hours),
    supabase
      .from("tasks")
      .select("id, title, due_at")
      .eq("owner_user_id", ownerUserId)
      .in("status", ["todo", "in_progress"])
      .not("due_at", "is", null)
      .gte("due_at", now.toISOString())
      .lte("due_at", in48Hours),
    supabase
      .from("invoices")
      .select("id, invoice_number, due_date")
      .eq("owner_user_id", ownerUserId)
      .in("status", ["issued", "partially_paid", "overdue"])
      .not("due_date", "is", null)
      .lt("due_date", today),
    supabase
      .from("documents")
      .select("id, title")
      .eq("owner_user_id", ownerUserId)
      .eq("ocr_status", "failed"),
  ]);

  const candidates: Array<{
    owner_user_id: string;
    channel: "in_app";
    title: string;
    body: string;
    dedupe_key: string;
    link_url: string;
    resource_type: string;
    resource_id: string;
  }> = [];

  for (const a of apptsRes.data ?? []) {
    candidates.push({
      owner_user_id: ownerUserId,
      channel: "in_app",
      title: locale === "fr" ? `Rendez-vous proche : ${a.title}` : `موعد قريب: ${a.title}`,
      body: new Date(a.starts_at).toLocaleString(locale === "ar" ? "ar-TN" : "fr-TN"),
      dedupe_key: `appt:${a.id}:${a.starts_at.slice(0, 10)}`,
      link_url: `/${locale}/calendar`,
      resource_type: "appointment",
      resource_id: a.id,
    });
  }

  for (const t of tasksRes.data ?? []) {
    candidates.push({
      owner_user_id: ownerUserId,
      channel: "in_app",
      title: locale === "fr" ? `Échéance tâche : ${t.title}` : `أجل مهمة قريب: ${t.title}`,
      body: t.due_at ? new Date(t.due_at).toLocaleString(locale === "ar" ? "ar-TN" : "fr-TN") : "",
      dedupe_key: `task:${t.id}:${String(t.due_at).slice(0, 10)}`,
      link_url: `/${locale}/tasks`,
      resource_type: "task",
      resource_id: t.id,
    });
  }

  for (const inv of overdueRes.data ?? []) {
    candidates.push({
      owner_user_id: ownerUserId,
      channel: "in_app",
      title:
        locale === "fr"
          ? `Facture en retard : ${inv.invoice_number}`
          : `فاتورة متأخرة السداد: ${inv.invoice_number}`,
      body: `Due: ${inv.due_date}`,
      dedupe_key: `invoice_overdue:${inv.id}:${inv.due_date}`,
      link_url: `/${locale}/finance/invoices/${inv.id}`,
      resource_type: "invoice",
      resource_id: inv.id,
    });
  }

  for (const doc of failedDocsRes.data ?? []) {
    candidates.push({
      owner_user_id: ownerUserId,
      channel: "in_app",
      title:
        locale === "fr"
          ? `Échec OCR document : ${doc.title}`
          : `فشل معالجة OCR لوثيقة: ${doc.title}`,
      body: locale === "fr" ? "Réessayer depuis la fiche document." : "يمكنك إعادة المحاولة من صفحة الوثيقة.",
      dedupe_key: `doc_ocr_failed:${doc.id}`,
      link_url: `/${locale}/documents/${doc.id}`,
      resource_type: "document",
      resource_id: doc.id,
    });
  }

  if (candidates.length === 0) return { created: 0 };

  const { data } = await supabase
    .from("notifications")
    .upsert(candidates, { onConflict: "owner_user_id,dedupe_key", ignoreDuplicates: true })
    .select("id");

  return { created: data?.length ?? 0 };
}
