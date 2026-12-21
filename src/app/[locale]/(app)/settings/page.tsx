import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase7Labels } from "@/i18n/phase7-labels";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardTitle } from "@/components/ui/Card";

export default async function SettingsHubPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t7 = getPhase7Labels(locale);

  const items = [
    { href: `/${locale}/settings/profile`, title: t7.sections.profile },
    { href: `/${locale}/settings/office`, title: t7.sections.office },
    { href: `/${locale}/settings/localization`, title: t7.sections.localization },
    { href: `/${locale}/settings/invoices`, title: t7.sections.invoices },
    { href: `/${locale}/settings/notifications`, title: t7.sections.notifications },
    { href: `/${locale}/settings/ai`, title: t7.sections.ai },
    { href: `/${locale}/settings/data-export`, title: t7.sections.export },
  ];

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="settings">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">{t7.settingsTitle}</h1>
          <p className="text-sm text-foreground-muted mt-1">{t7.settingsSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="block">
              <Card className="hover:border-navy-700 transition-colors h-full">
                <CardContent className="flex items-center justify-between">
                  <CardTitle>{item.title}</CardTitle>
                  <span className="text-navy-900">→</span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
