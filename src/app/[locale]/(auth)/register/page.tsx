import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { canRegisterInitialLawyer } from "@/server/auth/onboarding";
import { AuthLayoutShell } from "@/components/layout/AuthLayoutShell";
import { RegisterForm } from "@/components/auth/AuthForms";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const isSupabaseConfigured = getSupabasePublicEnv() !== null;
  const guard = isSupabaseConfigured
    ? await canRegisterInitialLawyer()
    : { allowed: false };

  return (
    <AuthLayoutShell locale={locale} dictionary={dict}>
      <Card>
        <CardHeader>
          <CardTitle>{dict.auth.registerTitle}</CardTitle>
          <CardDescription>{dict.auth.registerSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <RegisterForm
            locale={locale}
            dict={dict}
            isSupabaseConfigured={isSupabaseConfigured}
            isRegistrationAllowed={guard.allowed}
          />

          <p className="text-xs text-center text-foreground-muted">
            {dict.auth.hasAccount}{" "}
            <Link
              href={`/${locale}/login`}
              className="font-medium text-navy-900 hover:underline"
            >
              {dict.common.signIn}
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayoutShell>
  );
}
