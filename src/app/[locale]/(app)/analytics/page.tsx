import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase7Labels } from "@/i18n/phase7-labels";
import { getAnalyticsData } from "@/server/analytics/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t7 = getPhase7Labels(locale);
  const data = await getAnalyticsData({ from: sp.from, to: sp.to });
  const isFr = locale === "fr";

  const maxMonthlyVal = Math.max(
    1,
    ...data.financial.monthlySeries.flatMap((m) => [m.invoiced, m.collected])
  );

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="analytics">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{t7.analyticsTitle}</h1>
            <p className="text-sm text-foreground-muted mt-1">{t7.analyticsSubtitle}</p>
          </div>
          <form method="GET" className="flex flex-wrap items-end gap-2">
            <input
              type="date"
              name="from"
              defaultValue={sp.from ?? ""}
              className="h-9 px-3 rounded-lg border border-border bg-surface text-xs"
            />
            <input
              type="date"
              name="to"
              defaultValue={sp.to ?? ""}
              className="h-9 px-3 rounded-lg border border-border bg-surface text-xs"
            />
            <Button type="submit" size="sm" variant="secondary">
              {isFr ? "Filtrer" : "تصفية"}
            </Button>
          </form>
        </div>

        {/* Practice Overview */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-navy-950">{t7.practiceOverview}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: isFr ? "Total clients" : "إجمالي الموكلين", value: data.practice.totalClients },
              { label: isFr ? "Actifs / Archivés" : "نشطون / مؤرشفون", value: `${data.practice.activeClients} / ${data.practice.archivedClients}` },
              { label: isFr ? "Total affaires" : "إجمالي القضايا", value: data.practice.totalCases },
              { label: isFr ? "Tâches en attente / retard" : "مهام معلقة / متأخرة", value: `${data.practice.pendingTasks} / ${data.practice.overdueTasks}` },
              { label: isFr ? "Docs (30j) / RDV à venir" : "وثائق (30ي) / مواعيد", value: `${data.practice.recentDocumentsCount} / ${data.practice.upcomingAppointments}` },
            ].map((item) => (
              <Card key={item.label}>
                <CardContent>
                  <p className="text-xs text-foreground-muted">{item.label}</p>
                  <p className="text-xl font-bold text-navy-900 mt-1">{item.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Financial Analytics */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-navy-950">{t7.financialAnalytics}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent>
                <p className="text-xs text-foreground-muted">{isFr ? "Total facturé" : "إجمالي المفوتر"}</p>
                <p className="text-xl font-bold text-navy-900 mt-1">{data.financial.totalInvoicedTnd} TND</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="text-xs text-foreground-muted">{isFr ? "Total encaissé" : "إجمالي المحصّل"}</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">{data.financial.totalCollectedTnd} TND</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="text-xs text-foreground-muted">{isFr ? "Solde restant" : "الرصيد المتبقي"}</p>
                <p className="text-xl font-bold text-navy-950 mt-1">{data.financial.outstandingTnd} TND</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="text-xs text-foreground-muted">{isFr ? "Factures en retard" : "فواتير متأخرة"}</p>
                <p className="text-xl font-bold text-amber-700 mt-1">{data.financial.overdueInvoices}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{isFr ? "Évolution mensuelle (Facturé vs Encaissé)" : "التطور الشهري (المفوتر مقابل المحصّل)"}</CardTitle>
            </CardHeader>
            <CardContent>
              {data.financial.monthlySeries.length === 0 ? (
                <p className="text-xs text-foreground-muted py-6 text-center">
                  {isFr ? "Aucune donnée financière sur cette période." : "لا توجد بيانات مالية في هذه الفترة."}
                </p>
              ) : (
                <div className="space-y-3">
                  {data.financial.monthlySeries.map((m) => (
                    <div key={m.month} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium">{m.month}</span>
                        <span className="text-foreground-muted">
                          {m.invoiced.toFixed(3)} / {m.collected.toFixed(3)} TND
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div
                          className="h-2 rounded-full bg-navy-800"
                          style={{ width: `${Math.round((m.invoiced / maxMonthlyVal) * 100)}%` }}
                        />
                        <div
                          className="h-2 rounded-full bg-emerald-600"
                          style={{ width: `${Math.round((m.collected / maxMonthlyVal) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Workload Analytics */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{isFr ? "Affaires par statut" : "القضايا حسب الحالة"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.workload.casesByStatus.length === 0 ? (
                <p className="text-foreground-muted">—</p>
              ) : (
                data.workload.casesByStatus.map((row) => (
                  <div key={row.label} className="flex justify-between">
                    <span>{row.label}</span>
                    <span className="font-semibold">{row.count}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{isFr ? "Affaires par matière" : "القضايا حسب النوع"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.workload.casesByType.length === 0 ? (
                <p className="text-foreground-muted">—</p>
              ) : (
                data.workload.casesByType.map((row) => (
                  <div key={row.label} className="flex justify-between">
                    <span>{row.label}</span>
                    <span className="font-semibold">{row.count}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{isFr ? "Tâches & OCR" : "المهام ومعالجة الوثائق"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span>{isFr ? "Tâches terminées" : "المهام المنجزة"}</span>
                <span className="font-semibold">{data.workload.tasksCompleted}</span>
              </div>
              <div className="flex justify-between">
                <span>{isFr ? "Tâches en attente" : "المهام المعلقة"}</span>
                <span className="font-semibold">{data.workload.tasksPending}</span>
              </div>
              {data.workload.docOcrStats.map((d) => (
                <div key={d.label} className="flex justify-between">
                  <span>OCR: {d.label}</span>
                  <span className="font-semibold">{d.count}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
