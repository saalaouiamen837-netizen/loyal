import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { getCaseDetail } from "@/server/cases/queries";
import { listClients } from "@/server/clients/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { CaseEventForm, CaseForm } from "@/components/modules/CasesModule";

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: rawLocale }));
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);

  const [detail, clients] = await Promise.all([
    getCaseDetail(id),
    listClients({ status: "active" }),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="cases">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href={`/${locale}/cases`} className="text-xs text-navy-900 hover:underline">
              ← {t.cases.title}
            </Link>
            <h1 className="text-2xl font-bold text-navy-950 mt-1">
              {detail.caseRecord.reference}
            </h1>
          </div>
          <Badge variant="navy">{t.cases.statuses[detail.caseRecord.status]}</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t.cases.editTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <CaseForm
              locale={locale}
              clients={clients}
              caseRecord={detail.caseRecord}
            />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t.cases.addEventTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <CaseEventForm locale={locale} caseId={detail.caseRecord.id} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.cases.eventsTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {detail.events.length === 0 ? (
                <p className="text-xs text-foreground-muted">{t.noData}</p>
              ) : (
                detail.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-border p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline">
                        {t.cases.eventTypes[
                          ev.event_type as keyof typeof t.cases.eventTypes
                        ] ?? ev.event_type}
                      </Badge>
                      <span className="text-[11px] text-foreground-muted">
                        {new Date(ev.event_date).toLocaleString(
                          locale === "ar" ? "ar-TN" : "fr-TN"
                        )}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-navy-950">{ev.title}</p>
                    {ev.outcome && (
                      <p className="text-xs text-foreground-muted">{ev.outcome}</p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
