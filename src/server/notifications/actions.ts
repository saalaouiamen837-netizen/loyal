"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedUser } from "@/server/auth/require-user";
import { syncIdempotentNotifications } from "./scheduler";
import type { Locale } from "@/i18n/config";

export async function listNotifications() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { items: [], unreadCount: 0 };

  const { data } = await auth.supabase
    .from("notifications")
    .select("*")
    .eq("owner_user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const items = data ?? [];
  const unreadCount = items.filter((n) => !n.read_at).length;
  return { items, unreadCount };
}

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  if (!id) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  revalidatePath(`/${locale}/notifications`);
}

export async function markAllNotificationsReadAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") || "ar");
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("owner_user_id", auth.user.id)
    .is("read_at", null);

  revalidatePath(`/${locale}/notifications`);
}

export async function runNotificationSyncAction(formData: FormData): Promise<void> {
  const locale = (String(formData.get("locale") || "ar") === "fr"
    ? "fr"
    : "ar") as Locale;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await syncIdempotentNotifications({
    supabase: auth.supabase,
    ownerUserId: auth.user.id,
    locale,
  });

  revalidatePath(`/${locale}/notifications`);
}
