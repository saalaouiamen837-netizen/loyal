import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { getClientDetail } from "@/server/clients/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ClientForm } from "@/components/modules/ClientsModule";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: rawLocale }));
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);
  const detail = await getClientDetail(id);

  if (!detail) {
    notFound();
  }

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="clients">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={`/${locale}/clients`}
              className="text-xs text-navy-900 hover:underline"
            >
              ← {t.clients.title}
            </Link>
            <h1 className="text-2xl font-bold text-navy-950 mt-1">
              {detail.client.full_name}
            </h1>
          </div>
          <Badge variant={detail.client.status === "active" ? "navy" : "neutral"}>
            {detail.client.status === "active"
              ? t.clients.active
              : t.clients.archived}
          </Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t.clients.editTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <ClientForm locale={locale} client={detail.client} />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t.clients.relatedCases}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {detail.cases.length === 0 ? (
                <p className="text-xs text-foreground-muted">{t.noData}</p>
              ) : (
                detail.cases.map((cs) => (
                  <Link
                    key={cs.id}
                    href={`/${locale}/cases/${cs.id}`}
                    className="block rounded-lg border border-border p-3 hover:bg-surface-muted"
                  >
                    <p className="text-sm font-medium text-navy-900">{cs.reference}</p>
                    <p className="text-xs text-foreground-muted">{cs.case_type}</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.clients.relatedDocs}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {detail.documents.length === 0 ? (
                <p className="text-xs text-foreground-muted">{t.noData}</p>
              ) : (
                detail.documents.map((doc) => (
                  <div key={doc.id} className="rounded-lg border border-border p-3">
                    <p className="text-sm font-medium">{doc.title}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.clients.relatedNotes}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {detail.notes.length === 0 ? (
                <p className="text-xs text-foreground-muted">{t.noData}</p>
              ) : (
                detail.notes.map((n) => (
                  <div key={n.id} className="rounded-lg border border-border p-3 text-xs">
                    {n.content}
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
