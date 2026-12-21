import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getExtraFeaturesLabels } from "@/i18n/extra-features-labels";
import { listClients } from "@/server/clients/queries";
import { listCases } from "@/server/cases/queries";
import { AppShell } from "@/components/layout/AppShell";
import { DictationWorkspace } from "@/components/modules/DictationModule";

export default async function DictationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t = getExtraFeaturesLabels(locale).dictation;

  const [clients, cases] = await Promise.all([
    listClients({ status: "active" }),
    listCases(),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="dictation">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">{t.title}</h1>
          <p className="text-sm text-foreground-muted mt-1">{t.subtitle}</p>
        </div>

        <DictationWorkspace locale={locale} clients={clients} cases={cases} />
      </div>
    </AppShell>
  );
}
