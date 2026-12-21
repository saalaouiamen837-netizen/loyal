import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getExtraFeaturesLabels } from "@/i18n/extra-features-labels";
import { AppShell } from "@/components/layout/AppShell";
import { CaseFollowUpWorkspace } from "@/components/modules/CaseFollowUpModule";

export default async function CaseFollowUpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t = getExtraFeaturesLabels(locale).caseFollowUp;

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="caseFollowUp">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">{t.title}</h1>
          <p className="text-sm text-foreground-muted mt-1">{t.subtitle}</p>
        </div>

        <CaseFollowUpWorkspace locale={locale} />
      </div>
    </AppShell>
  );
}
