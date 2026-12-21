import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { AuthLayoutShell } from "@/components/layout/AuthLayoutShell";
import { LoginForm } from "@/components/auth/AuthForms";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const isSupabaseConfigured = getSupabasePublicEnv() !== null;

  return (
    <AuthLayoutShell locale={locale} dictionary={dict}>
      <Card>
        <CardHeader>
          <CardTitle>{dict.auth.loginTitle}</CardTitle>
          <CardDescription>{dict.auth.loginSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <LoginForm
            locale={locale}
            dict={dict}
            isSupabaseConfigured={isSupabaseConfigured}
          />

          <p className="text-xs text-center text-foreground-muted">
            {dict.auth.noAccount}{" "}
            <Link
              href={`/${locale}/register`}
              className="font-medium text-navy-900 hover:underline"
            >
              {dict.common.createAccount}
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayoutShell>
  );
}
