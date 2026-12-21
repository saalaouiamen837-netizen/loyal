import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase6Labels } from "@/i18n/phase6-labels";
import { listClients } from "@/server/clients/queries";
import { listCases } from "@/server/cases/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/Card";
import { InvoiceEditorForm } from "@/components/modules/FinanceModule";

export default async function NewInvoicePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t6 = getPhase6Labels(locale);

  const [clients, cases] = await Promise.all([
    listClients({ status: "active" }),
    listCases(),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="finance">
      <div className="space-y-6">
        <div>
          <Link
            href={`/${locale}/finance/invoices`}
            className="text-xs text-navy-900 hover:underline"
          >
            ← {t6.navInvoices}
          </Link>
          <h1 className="text-2xl font-bold text-navy-950 mt-1">
            {t6.navNewInvoice}
          </h1>
        </div>

        <Card>
          <CardContent>
            <InvoiceEditorForm locale={locale} clients={clients} cases={cases} />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
