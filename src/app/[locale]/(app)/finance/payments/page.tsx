import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase6Labels } from "@/i18n/phase6-labels";
import { listPayments } from "@/server/finance/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/Card";

export default async function PaymentsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t6 = getPhase6Labels(locale);
  const payments = await listPayments();

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="finance">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href={`/${locale}/finance`}
              className="text-xs text-navy-900 hover:underline"
            >
              ← {t6.financeTitle}
            </Link>
            <h1 className="text-2xl font-bold text-navy-950 mt-1">
              {t6.navPayments}
            </h1>
          </div>
          <p className="text-xs text-foreground-muted">{t6.noGatewayNote}</p>
        </div>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted">
                <tr>
                  <th className="py-3 px-4 text-start">{t6.invoiceNumber}</th>
                  <th className="py-3 px-4 text-start">{t6.paymentAmount}</th>
                  <th className="py-3 px-4 text-start">{t6.paymentMethod}</th>
                  <th className="py-3 px-4 text-start">{t6.paymentRef}</th>
                  <th className="py-3 px-4 text-start">{t6.paymentDate}</th>
                  <th className="py-3 px-4 text-start">{t6.downloadReceipt}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-foreground-muted">
                      {t6.noGatewayNote}
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-medium text-navy-900">
                        <Link
                          href={`/${locale}/finance/invoices/${p.invoice_id}`}
                          className="hover:underline"
                        >
                          {p.invoices?.invoice_number ?? "—"}
                        </Link>
                      </td>
                      <td className="py-3 px-4 font-medium">{p.amount_tnd} TND</td>
                      <td className="py-3 px-4">
                        {t6.methods[p.method as keyof typeof t6.methods] ?? p.method}
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {p.reference ?? "—"}
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {new Date(p.paid_at).toLocaleDateString(
                          locale === "ar" ? "ar-TN" : "fr-TN"
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <a
                          href={`/api/finance/payments/${p.id}/receipt`}
                          className="text-xs font-medium text-navy-900 hover:underline"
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
