import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase6Labels } from "@/i18n/phase6-labels";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { listInvoices } from "@/server/finance/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export default async function InvoicesListPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t6 = getPhase6Labels(locale);
  const t3 = getPhase3Labels(locale);
  const invoices = await listInvoices({ query: sp.q, status: sp.status });

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="finance">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-navy-950">{t6.navInvoices}</h1>
          <ButtonLink href={`/${locale}/finance/invoices/new`}>
            + {t6.navNewInvoice}
          </ButtonLink>
        </div>

        <form method="GET" className="flex flex-wrap gap-3">
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder={t6.invoiceNumber}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm min-w-[220px]"
          />
          <select
            name="status"
            defaultValue={sp.status ?? "all"}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="all">{t3.all}</option>
            {Object.entries(t6.statuses).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary">
            {t3.filter}
          </Button>
        </form>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted">
                <tr>
                  <th className="py-3 px-4 text-start">{t6.invoiceNumber}</th>
                  <th className="py-3 px-4 text-start">{t3.cases.client}</th>
                  <th className="py-3 px-4 text-start">{t6.amountTnd}</th>
                  <th className="py-3 px-4 text-start">{t6.dueDate}</th>
                  <th className="py-3 px-4 text-start">{t3.status}</th>
                  <th className="py-3 px-4 text-start">{t3.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-foreground-muted">
                      {t3.noData}
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-muted/50">
                      <td className="py-3 px-4 font-medium text-navy-900">
                        <Link
                          href={`/${locale}/finance/invoices/${inv.id}`}
                          className="hover:underline"
                        >
                          {inv.invoice_number}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {inv.clients?.full_name ?? "—"}
                      </td>
                      <td className="py-3 px-4 font-medium">{inv.amount_tnd} TND</td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {inv.due_date ?? "—"}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={inv.status === "paid" ? "navy" : "outline"}>
                          {t6.statuses[inv.status]}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 flex items-center gap-3">
                        <Link
                          href={`/${locale}/finance/invoices/${inv.id}`}
                          className="text-xs text-navy-900 hover:underline"
                        >
                          {t3.viewDetails}
                        </Link>
                        <a
                          href={`/api/finance/invoices/${inv.id}/pdf`}
                          className="text-xs text-foreground-muted hover:underline"
                        >
                          PDF
                        </a>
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
