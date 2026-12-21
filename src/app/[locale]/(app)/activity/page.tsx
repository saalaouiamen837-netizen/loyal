import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase7Labels } from "@/i18n/phase7-labels";
import { listAuditLogs } from "@/server/activity/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";

export default async function ActivityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t7 = getPhase7Labels(locale);
  const logs = await listAuditLogs(100);
  const isFr = locale === "fr";

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="dashboard">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">{t7.activityTitle}</h1>
          <p className="text-sm text-foreground-muted mt-1">{t7.activitySubtitle}</p>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted">
                <tr>
                  <th className="py-3 px-4 text-start">{isFr ? "Action" : "العملية"}</th>
                  <th className="py-3 px-4 text-start">{isFr ? "Entité" : "الكيان"}</th>
                  <th className="py-3 px-4 text-start">{isFr ? "Détails" : "البيانات"}</th>
                  <th className="py-3 px-4 text-start">{isFr ? "Date" : "التاريخ"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-xs text-foreground-muted">
                      {isFr ? "Aucune activité enregistrée." : "لا يوجد سجل نشاط بعد."}
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4">
                        <Badge variant="navy">{log.action}</Badge>
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {log.resource_type}
                        {log.resource_id ? ` (${log.resource_id.slice(0, 8)})` : ""}
                      </td>
                      <td className="py-3 px-4 text-xs text-foreground-muted">
                        {JSON.stringify(log.metadata ?? {})}
                      </td>
                      <td className="py-3 px-4 text-xs text-foreground-muted">
                        {new Date(log.created_at).toLocaleString(
                          locale === "ar" ? "ar-TN" : "fr-TN"
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
