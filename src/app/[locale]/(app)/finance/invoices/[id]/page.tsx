import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase6Labels } from "@/i18n/phase6-labels";
import { getInvoiceDetail } from "@/server/finance/queries";
import { listClients } from "@/server/clients/queries";
import { listCases } from "@/server/cases/queries";
import { updateInvoiceStatusAction } from "@/server/finance/actions";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  InvoiceEditorForm,
  RegisterPaymentForm,
} from "@/components/modules/FinanceModule";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: rawLocale }));
  const dict = getDictionary(locale);
  const t6 = getPhase6Labels(locale);

  const [detail, clients, cases] = await Promise.all([
    getInvoiceDetail(id),
    listClients({ status: "active" }),
    listCases(),
  ]);

  if (!detail) {
    notFound();
  }

  const { invoice, payments, balance } = detail;

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="finance">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href={`/${locale}/finance/invoices`}
              className="text-xs text-navy-900 hover:underline"
            >
              ← {t6.navInvoices}
            </Link>
            <h1 className="text-2xl font-bold text-navy-950 mt-1">
              {invoice.invoice_number}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={invoice.status === "paid" ? "navy" : "outline"}>
              {t6.statuses[invoice.status]}
            </Badge>
            <a
              href={`/api/finance/invoices/${invoice.id}/pdf`}
              className="inline-flex h-9 items-center px-4 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800"
            >
              {t6.downloadPdf}
            </a>
          </div>
        </div>

        {/* Totals Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent>
              <p className="text-xs text-foreground-muted">{t6.amountTnd}</p>
              <p className="text-xl font-bold text-navy-900 mt-1">
                {balance.totalTnd} TND
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-xs text-foreground-muted">{t6.paidTnd}</p>
              <p className="text-xl font-bold text-emerald-700 mt-1">
                {balance.paidTnd} TND
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-xs text-foreground-muted">{t6.outstandingTnd}</p>
              <p className="text-xl font-bold text-navy-950 mt-1">
                {balance.outstandingTnd} TND
              </p>
            </CardContent>
          </Card>
        </div>

        {invoice.status === "draft" ? (
          <Card>
            <CardHeader>
              <CardTitle>{t6.updateDraft}</CardTitle>
            </CardHeader>
            <CardContent>
              <InvoiceEditorForm
                locale={locale}
                clients={clients}
                cases={cases}
                invoice={invoice}
              />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t6.lineItems}</CardTitle>
              <div className="flex gap-2">
                {invoice.status !== "cancelled" && invoice.status !== "paid" && (
                  <form action={updateInvoiceStatusAction}>
                    <input type="hidden" name="id" value={invoice.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="status" value="overdue" />
                    <Button type="submit" size="sm" variant="secondary">
                      {t6.statuses.overdue}
                    </Button>
                  </form>
                )}
                {invoice.status !== "cancelled" && (
                  <form action={updateInvoiceStatusAction}>
                    <input type="hidden" name="id" value={invoice.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="status" value="cancelled" />
                    <Button type="submit" size="sm" variant="ghost">
                      {t6.statuses.cancelled}
                    </Button>
                  </form>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted">
                  <tr>
                    <th className="py-3 px-4 text-start">{t6.description}</th>
                    <th className="py-3 px-4 text-start">{t6.qty}</th>
                    <th className="py-3 px-4 text-start">{t6.unitPrice}</th>
                    <th className="py-3 px-4 text-start">{t6.lineTotal}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(invoice.line_items ?? []).map((line, i) => (
                    <tr key={i}>
                      <td className="py-3 px-4">{line.description}</td>
                      <td className="py-3 px-4">{line.quantity}</td>
                      <td className="py-3 px-4">{line.unitPriceTnd} TND</td>
                      <td className="py-3 px-4 font-medium">{line.lineTotalTnd} TND</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {invoice.status !== "cancelled" && balance.outstandingMillimes > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t6.registerPayment}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-foreground-muted">{t6.noGatewayNote}</p>
                <RegisterPaymentForm
                  locale={locale}
                  invoiceId={invoice.id}
                  outstandingTnd={balance.outstandingTnd}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>{t6.navPayments}</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {payments.length === 0 ? (
                <p className="py-8 text-center text-xs text-foreground-muted">
                  {t6.noGatewayNote}
                </p>
              ) : (
                payments.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-navy-900">{p.amount_tnd} TND</p>
                      <p className="text-foreground-muted">
                        {t6.methods[p.method as keyof typeof t6.methods] ?? p.method} ·{" "}
                        {new Date(p.paid_at).toLocaleDateString(
                          locale === "ar" ? "ar-TN" : "fr-TN"
                        )}
                      </p>
                    </div>
                    <a
                      href={`/api/finance/payments/${p.id}/receipt`}
                      className="text-navy-900 font-medium hover:underline"
                    >
                      {t6.downloadReceipt}
                    </a>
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
