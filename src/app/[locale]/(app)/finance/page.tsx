import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase6Labels } from "@/i18n/phase6-labels";
import { getFinanceDashboard } from "@/server/finance/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export default async function FinancePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t6 = getPhase6Labels(locale);
  const summary = await getFinanceDashboard({ from: sp.from, to: sp.to });

  const kpis = [
    { label: t6.kpis.totalInvoiced, value: `${summary.totalInvoicedTnd} TND` },
    { label: t6.kpis.totalCollected, value: `${summary.totalCollectedTnd} TND` },
    { label: t6.kpis.outstanding, value: `${summary.outstandingTnd} TND` },
    { label: t6.kpis.monthlyRevenue, value: `${summary.monthlyRevenueTnd} TND` },
    { label: t6.kpis.overdueCount, value: String(summary.overdueCount) },
  ];

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="finance">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{t6.financeTitle}</h1>
            <p className="text-sm text-foreground-muted mt-1">{t6.financeSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/${locale}/finance/invoices`} variant="secondary">
              {t6.navInvoices}
            </ButtonLink>
            <ButtonLink href={`/${locale}/finance/payments`} variant="secondary">
              {t6.navPayments}
            </ButtonLink>
            <ButtonLink href={`/${locale}/finance/invoices/new`} variant="primary">
              + {t6.navNewInvoice}
            </ButtonLink>
          </div>
        </div>

        <form method="GET" className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="block text-xs text-foreground-muted">{t6.fromDate}</label>
            <input
              type="date"
              name="from"
              defaultValue={sp.from ?? ""}
              className="h-9 px-3 rounded-lg border border-border bg-surface text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-foreground-muted">{t6.toDate}</label>
            <input
              type="date"
              name="to"
              defaultValue={sp.to ?? ""}
              className="h-9 px-3 rounded-lg border border-border bg-surface text-xs"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary">
            {t6.filterRange}
          </Button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {kpis.map((k) => (
            <Card key={k.label}>
              <CardContent className="space-y-1">
                <p className="text-xs text-foreground-muted">{k.label}</p>
                <p className="text-xl font-bold text-navy-900">{k.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t6.navPayments}</CardTitle>
            <Link
              href={`/${locale}/finance/payments`}
              className="text-xs text-navy-900 hover:underline"
            >
              {t6.navPayments} →
            </Link>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted">
                <tr>
                  <th className="py-3 px-4 text-start">{t6.invoiceNumber}</th>
                  <th className="py-3 px-4 text-start">{t6.paymentAmount}</th>
                  <th className="py-3 px-4 text-start">{t6.paymentMethod}</th>
                  <th className="py-3 px-4 text-start">{t6.paymentDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {summary.recentPayments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-foreground-muted">
                      {t6.noGatewayNote}
                    </td>
                  </tr>
                ) : (
                  summary.recentPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-medium text-navy-900">
                        <Link
                          href={`/${locale}/finance/invoices/${p.invoice_id}`}
                          className="hover:underline"
                        >
                          {p.invoices?.invoice_number ?? "—"}
                        </Link>
                      </td>
                      <td className="py-3 px-4">{p.amount_tnd} TND</td>
                      <td className="py-3 px-4">
                        {t6.methods[p.method as keyof typeof t6.methods] ?? p.method}
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {new Date(p.paid_at).toLocaleDateString(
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
