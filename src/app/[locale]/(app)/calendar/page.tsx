import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { listCalendarItems } from "@/server/calendar/queries";
import { listCases } from "@/server/cases/queries";
import { listClients } from "@/server/clients/queries";
import { AppShell } from "@/components/layout/AppShell";
import { CalendarWorkspace } from "@/components/modules/CalendarModule";

export default async function CalendarPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);

  const [items, cases, clients] = await Promise.all([
    listCalendarItems(),
    listCases(),
    listClients({ status: "active" }),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="calendar">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">{t.calendar.title}</h1>
          <p className="text-sm text-foreground-muted mt-1">
            {t.calendar.subtitle}
          </p>
        </div>

        <CalendarWorkspace
          locale={locale}
          items={items}
          cases={cases}
          clients={clients}
        />
      </div>
    </AppShell>
  );
}
