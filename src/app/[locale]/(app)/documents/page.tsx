import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase4Labels } from "@/i18n/phase4-labels";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { listDocuments } from "@/server/documents/queries";
import { listClients } from "@/server/clients/queries";
import { listCases } from "@/server/cases/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { DocumentUploadPanel } from "@/components/modules/DocumentsModule";

function extractExcerpt(text: string | null, query?: string): string | null {
  if (!text) return null;
  if (!query || !query.trim()) return text.slice(0, 140);
  const idx = text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (idx === -1) return text.slice(0, 140);
  const start = Math.max(0, idx - 40);
  return (start > 0 ? "..." : "") + text.slice(start, idx + 120);
}

export default async function DocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; category?: string; ocr?: string }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t4 = getPhase4Labels(locale);
  const t3 = getPhase3Labels(locale);

  const [documents, clients, cases] = await Promise.all([
    listDocuments({
      query: sp.q,
      category: sp.category,
      ocrStatus: sp.ocr,
    }),
    listClients({ status: "active" }),
    listCases(),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="documents">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{t4.title}</h1>
            <p className="text-sm text-foreground-muted mt-1">{t4.subtitle}</p>
          </div>
        </div>

        <DocumentUploadPanel locale={locale} clients={clients} cases={cases} />

        <form method="GET" className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder={t4.searchPlaceholder}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm min-w-[260px] flex-1"
          />
          <select
            name="category"
            defaultValue={sp.category ?? "all"}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="all">{t3.all}</option>
            {Object.entries(t4.categories).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <select
            name="ocr"
            defaultValue={sp.ocr ?? "all"}
            className="h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="all">{t4.ocrStatus}: {t3.all}</option>
            {Object.entries(t4.ocrStatuses).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary">
            {t3.filter}
          </Button>
        </form>

        <Card>
          <CardContent className="p-0 divide-y divide-border">
            {documents.length === 0 ? (
              <p className="py-10 px-5 text-center text-sm text-foreground-muted">
                {t4.empty}
              </p>
            ) : (
              documents.map((doc) => {
                const excerpt = extractExcerpt(doc.searchable_text, sp.q);
                return (
                  <div
                    key={doc.id}
                    className="p-4 sm:px-5 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/${locale}/documents/${doc.id}`}
                          className="font-semibold text-sm text-navy-900 hover:underline"
                        >
                          {doc.title}
                        </Link>
                        <Badge variant="outline">
                          {t4.categories[doc.category as keyof typeof t4.categories] ??
                            doc.category}
                        </Badge>
                        <Badge variant={doc.ocr_status === "failed" ? "neutral" : "navy"}>
                          {t4.ocrStatuses[doc.ocr_status as keyof typeof t4.ocrStatuses] ??
                            doc.ocr_status}
                        </Badge>
                      </div>
                      <p className="text-xs text-foreground-muted">
                        {doc.clients?.full_name ? `${doc.clients.full_name} · ` : ""}
                        {doc.cases?.reference ? `${doc.cases.reference} · ` : ""}
                        {doc.mime_type}
                      </p>
                      {excerpt && (
                        <p className="text-xs text-foreground-muted bg-surface-muted rounded-md px-2.5 py-1.5">
                          {excerpt}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/${locale}/documents/${doc.id}`}
                        className="inline-flex h-8 items-center px-3 rounded-md border border-border bg-surface text-xs font-medium hover:bg-surface-muted"
                      >
                        {t4.openDoc}
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
