import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase7Labels } from "@/i18n/phase7-labels";
import { getWorkspaceSettings } from "@/server/settings/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/Card";
import { NotificationPrefsForm } from "@/components/modules/SettingsForms";

export default async function NotificationPrefsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t7 = getPhase7Labels(locale);
  const data = await getWorkspaceSettings();

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="settings">
      <div className="space-y-6">
        <div>
          <Link href={`/${locale}/settings`} className="text-xs text-navy-900 hover:underline">
            ← {t7.settingsTitle}
          </Link>
          <h1 className="text-2xl font-bold text-navy-950 mt-1">
            {t7.sections.notifications}
          </h1>
        </div>
        {data && (
          <Card>
            <CardContent>
              <NotificationPrefsForm locale={locale} settings={data.settings} />
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
