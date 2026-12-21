import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { resolveLocale } from "@/i18n/resolve-locale";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ProtectedAppLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    redirect(`/${locale}/login`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  return <>{children}</>;
}
