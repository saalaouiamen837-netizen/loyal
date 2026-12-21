import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { listCases } from "@/server/cases/queries";
import { listClients } from "@/server/clients/queries";
import { archiveCaseAction } from "@/server/cases/actions";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { CaseCreateToggle } from "@/components/modules/CasesModule";

export default async function CasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);

  const statusFilter =
    sp.status === "open" ||
    sp.status === "pending" ||
    sp.status === "closed" ||
    sp.status === "archived"
      ? sp.status
      : "all";

  const [cases, clients] = await Promise.all([
    listCases({ query: sp.q, status: statusFilter }),
    listClients({ status: "active" }),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="cases">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{t.cases.title}</h1>
            <p className="text-sm text-foreground-muted mt-1">{t.cases.subtitle}</p>
          </div>
          <CaseCreateToggle locale={locale} clients={clients} />
        </div>

        <form method="GET" className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder={t.search}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm min-w-[220px]"
          />
          <select
            name="status"
            defaultValue={statusFilter}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="all">{t.all}</option>
            <option value="open">{t.cases.statuses.open}</option>
            <option value="pending">{t.cases.statuses.pending}</option>
            <option value="closed">{t.cases.statuses.closed}</option>
            <option value="archived">{t.cases.statuses.archived}</option>
          </select>
          <Button type="submit" variant="secondary">
            {t.filter}
          </Button>
        </form>

        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted">
                <tr>
                  <th className="py-3 px-4 font-medium text-start">{t.cases.reference}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.cases.client}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.cases.caseType}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.cases.courtName}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.status}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cases.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-xs text-foreground-muted">
                      {t.noData}
                    </td>
                  </tr>
                ) : (
                  cases.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-muted/50">
                      <td className="py-3 px-4 font-medium text-navy-900">
                        <Link href={`/${locale}/cases/${c.id}`} className="hover:underline">
                          {c.reference}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {c.clients?.full_name ?? "—"}
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">{c.case_type}</td>
                      <td className="py-3 px-4 text-foreground-muted">{c.court_name ?? "—"}</td>
                      <td className="py-3 px-4">
                        <Badge variant={c.status === "open" ? "navy" : "neutral"}>
                          {t.cases.statuses[c.status]}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/${locale}/cases/${c.id}`}
                            className="text-xs font-medium text-navy-900 hover:underline"
                          >
                            {t.viewDetails}
                          </Link>
                          <form action={archiveCaseAction}>
                            <input type="hidden" name="id" value={c.id} />
                            <input type="hidden" name="locale" value={locale} />
                            <input
                              type="hidden"
                              name="status"
                              value={c.status === "archived" ? "open" : "archived"}
                            />
                            <button
                              type="submit"
                              className="text-xs text-foreground-muted hover:text-foreground cursor-pointer"
                            >
                              {c.status === "archived" ? t.restore : t.archive}
                            </button>
                          </form>
                        </div>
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
