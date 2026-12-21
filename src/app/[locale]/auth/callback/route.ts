import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logAuthAuditEvent } from "@/server/auth/onboarding";
import { isValidLocale, defaultLocale } from "@/i18n/config";

export async function GET(
  request: Request,
  context: { params: Promise<{ locale: string }> }
) {
  const { locale: rawLocale } = await context.params;
  const locale = isValidLocale(rawLocale) ? rawLocale : defaultLocale;
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || `/${locale}/dashboard`;

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user) {
        await logAuthAuditEvent({
          userId: data.user.id,
          action: "auth.email_confirmed_or_callback",
        });
        return NextResponse.redirect(`${origin}${next}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/${locale}/login`);
}
