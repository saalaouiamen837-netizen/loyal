import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { listClients } from "@/server/clients/queries";
import { toggleClientArchiveAction } from "@/server/clients/actions";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ClientCreateToggle } from "@/components/modules/ClientsModule";

export default async function ClientsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string; type?: string }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);

  const statusFilter =
    sp.status === "archived" || sp.status === "all" ? sp.status : "active";
  const typeFilter =
    sp.type === "individual" || sp.type === "company" ? sp.type : "all";

  const clients = await listClients({
    query: sp.q,
    status: statusFilter,
    clientType: typeFilter,
  });

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="clients">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{t.clients.title}</h1>
            <p className="text-sm text-foreground-muted mt-1">
              {t.clients.subtitle}
            </p>
          </div>
          <ClientCreateToggle locale={locale} />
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
            <option value="active">{t.clients.active}</option>
            <option value="archived">{t.clients.archived}</option>
            <option value="all">{t.all}</option>
          </select>
          <select
            name="type"
            defaultValue={typeFilter}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="all">{t.all}</option>
            <option value="individual">{t.clients.individual}</option>
            <option value="company">{t.clients.company}</option>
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
                  <th className="py-3 px-4 font-medium text-start">{t.clients.fullName}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.clients.clientType}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.clients.phone}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.clients.email}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.status}</th>
                  <th className="py-3 px-4 font-medium text-start">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {clients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-xs text-foreground-muted">
                      {t.noData}
                    </td>
                  </tr>
                ) : (
                  clients.map((client) => (
                    <tr key={client.id} className="hover:bg-surface-muted/50">
                      <td className="py-3 px-4 font-medium text-navy-900">
                        <Link href={`/${locale}/clients/${client.id}`} className="hover:underline">
                          {client.full_name}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">
                        {client.client_type === "company"
                          ? t.clients.company
                          : t.clients.individual}
                      </td>
                      <td className="py-3 px-4 text-foreground-muted">{client.phone ?? "—"}</td>
                      <td className="py-3 px-4 text-foreground-muted">{client.email ?? "—"}</td>
                      <td className="py-3 px-4">
                        <Badge variant={client.status === "active" ? "navy" : "neutral"}>
                          {client.status === "active"
                            ? t.clients.active
                            : t.clients.archived}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/${locale}/clients/${client.id}`}
                            className="text-xs font-medium text-navy-900 hover:underline"
                          >
                            {t.viewDetails}
                          </Link>
                          <form action={toggleClientArchiveAction}>
                            <input type="hidden" name="id" value={client.id} />
                            <input type="hidden" name="locale" value={locale} />
                            <input
                              type="hidden"
                              name="status"
                              value={client.status === "active" ? "archived" : "active"}
                            />
                            <button
                              type="submit"
                              className="text-xs text-foreground-muted hover:text-foreground cursor-pointer"
                            >
                              {client.status === "active" ? t.archive : t.restore}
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
