import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase4Labels } from "@/i18n/phase4-labels";
import { getDocumentDetail } from "@/server/documents/queries";
import {
  deleteDocumentAction,
  retryDocumentProcessingAction,
} from "@/server/documents/actions";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { NewVersionForm } from "@/components/modules/DocumentsModule";

export default async function DocumentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ versionId?: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const sp = await searchParams;
  const locale = await resolveLocale(Promise.resolve({ locale: rawLocale }));
  const dict = getDictionary(locale);
  const t4 = getPhase4Labels(locale);

  const detail = await getDocumentDetail(id, sp.versionId);
  if (!detail) {
    notFound();
  }

  const { document: doc, versions, activeVersion, signedPreviewUrl } = detail;
  const isPdf = activeVersion?.mime_type === "application/pdf";
  const isImage = activeVersion?.mime_type?.startsWith("image/") ?? false;

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="documents">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href={`/${locale}/documents`}
              className="text-xs text-navy-900 hover:underline"
            >
              ← {t4.title}
            </Link>
            <h1 className="text-2xl font-bold text-navy-950 mt-1">{doc.title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeVersion && (
              <a
                href={`/api/documents/${doc.id}/download?versionId=${activeVersion.id}`}
                className="inline-flex h-9 items-center px-4 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800"
              >
                {t4.download}
              </a>
            )}
            <form action={retryDocumentProcessingAction}>
              <input type="hidden" name="documentId" value={doc.id} />
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" size="sm" variant="secondary">
                {t4.retryOcr}
              </Button>
            </form>
            <form action={deleteDocumentAction}>
              <input type="hidden" name="documentId" value={doc.id} />
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" size="sm" variant="ghost">
                {t4.deleteDoc}
              </Button>
            </form>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{t4.preview}</CardTitle>
            </CardHeader>
            <CardContent>
              {signedPreviewUrl && isPdf ? (
                <iframe
                  src={signedPreviewUrl}
                  title={doc.title}
                  className="w-full h-[540px] rounded-lg border border-border"
                />
              ) : signedPreviewUrl && isImage ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={signedPreviewUrl}
                  alt={doc.title}
                  className="max-h-[540px] w-auto mx-auto rounded-lg border border-border"
                />
              ) : (
                <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-foreground-muted">
                  {t4.noPreviewNote}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t4.versionsTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <NewVersionForm locale={locale} documentId={doc.id} />
                <div className="divide-y divide-border">
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-navy-900">
                          v{v.version_number} — {v.original_filename}
                        </p>
                        <p className="text-foreground-muted">
                          {(v.size_bytes / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/${locale}/documents/${doc.id}?versionId=${v.id}`}
                          className="text-navy-900 hover:underline"
                        >
                          {t4.preview}
                        </Link>
                        <a
                          href={`/api/documents/${doc.id}/download?versionId=${v.id}`}
                          className="text-foreground-muted hover:underline"
                        >
                          ↓
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{t4.extractedTextTitle}</CardTitle>
                <Badge variant="outline">
                  {t4.ocrStatuses[doc.ocr_status as keyof typeof t4.ocrStatuses] ??
                    doc.ocr_status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2">
                {doc.processing_error && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2.5">
                    {doc.processing_error}
                  </p>
                )}
                <pre className="text-xs whitespace-pre-wrap leading-relaxed text-foreground bg-surface-muted p-3 rounded-lg max-h-72 overflow-y-auto">
                  {activeVersion?.extracted_text || t4.empty}
                </pre>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
