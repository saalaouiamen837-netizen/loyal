import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { getDashboardSummary } from "@/server/dashboard/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);
  const summary = await getDashboardSummary();

  const kpiCards = [
    {
      label: locale === "ar" ? "الموكلون النشطون" : "Clients actifs",
      value: String(summary.activeClients),
    },
    {
      label: locale === "ar" ? "القضايا الجارية" : "Affaires en cours",
      value: String(summary.openCases),
    },
    {
      label: locale === "ar" ? "المهام المعلقة" : "Tâches en attente",
      value: String(summary.pendingTasks),
    },
    {
      label: locale === "ar" ? "المواعيد القادمة" : "Rendez-vous à venir",
      value: String(summary.upcomingAppointments),
    },
  ];

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="dashboard">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">
              {dict.dashboard.welcomeTitle}
            </h1>
            <p className="text-sm text-foreground-muted mt-1">
              {t.cases.subtitle}
            </p>
          </div>
          <Badge variant="navy">{dict.nav.dashboard}</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpiCards.map((kpi) => (
            <Card key={kpi.label}>
              <CardContent className="space-y-1">
                <p className="text-xs font-medium text-foreground-muted">
                  {kpi.label}
                </p>
                <p className="text-2xl font-bold text-navy-900">{kpi.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{dict.dashboard.recentCasesTitle}</CardTitle>
              <Link
                href={`/${locale}/cases`}
                className="text-xs font-medium text-navy-900 hover:underline"
              >
                {t.cases.title} →
              </Link>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted">
                  <tr>
                    <th className="py-3 px-4 font-medium text-start">
                      {dict.dashboard.tableHeaders.reference}
                    </th>
                    <th className="py-3 px-4 font-medium text-start">
                      {dict.dashboard.tableHeaders.client}
                    </th>
                    <th className="py-3 px-4 font-medium text-start">
                      {dict.dashboard.tableHeaders.court}
                    </th>
                    <th className="py-3 px-4 font-medium text-start">
                      {dict.dashboard.tableHeaders.stage}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.recentCases.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-10 px-4 text-center text-xs text-foreground-muted"
                      >
                        {t.noData}
                      </td>
                    </tr>
                  ) : (
                    summary.recentCases.map((c) => (
                      <tr key={c.id} className="hover:bg-surface-muted/50">
                        <td className="py-3 px-4 font-medium text-navy-900">
                          <Link
                            href={`/${locale}/cases/${c.id}`}
                            className="hover:underline"
                          >
                            {c.reference}
                          </Link>
                        </td>
                        <td className="py-3 px-4 text-foreground-muted">
                          {c.clients?.full_name ?? "—"}
                        </td>
                        <td className="py-3 px-4 text-foreground-muted">
                          {c.court_name ?? "—"}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline">
                            {t.cases.statuses[c.status as keyof typeof t.cases.statuses] ??
                              c.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{dict.dashboard.upcomingTitle}</CardTitle>
              <Link
                href={`/${locale}/tasks`}
                className="text-xs font-medium text-navy-900 hover:underline"
              >
                {t.tasks.title} →
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {summary.upcomingTasks.length === 0 ? (
                <p className="text-xs text-foreground-muted py-4 text-center">
                  {t.noData}
                </p>
              ) : (
                summary.upcomingTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-lg border border-border p-3 space-y-1"
                  >
                    <p className="text-sm font-medium text-foreground">
                      {task.title}
                    </p>
                    <p className="text-xs text-foreground-muted">
                      {task.due_at
                        ? new Date(task.due_at).toLocaleDateString(
                            locale === "ar" ? "ar-TN" : "fr-TN"
                          )
                        : "—"}
                    </p>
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
