import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { AuthLayoutShell } from "@/components/layout/AuthLayoutShell";
import { ResetPasswordForm } from "@/components/auth/AuthForms";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

export default async function ResetPasswordPage({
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
          <CardTitle>{dict.auth.resetPasswordTitle}</CardTitle>
          <CardDescription>{dict.auth.resetPasswordSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <ResetPasswordForm
            locale={locale}
            dict={dict}
            isSupabaseConfigured={isSupabaseConfigured}
          />
        </CardContent>
      </Card>
    </AuthLayoutShell>
  );
}
