import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase7Labels } from "@/i18n/phase7-labels";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/Card";

export default async function DataExportPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t7 = getPhase7Labels(locale);
  const isFr = locale === "fr";

  const entities = [
    { key: "clients", label: isFr ? "Clients" : "الموكلون" },
    { key: "cases", label: isFr ? "Affaires" : "القضايا" },
    { key: "tasks", label: isFr ? "Tâches" : "المهام" },
    { key: "appointments", label: isFr ? "Rendez-vous" : "المواعيد" },
    { key: "notes", label: isFr ? "Notes" : "الملاحظات" },
    { key: "invoices", label: isFr ? "Factures" : "الفواتير" },
    { key: "payments", label: isFr ? "Paiements" : "الدفوعات" },
    { key: "documents", label: isFr ? "Métadonnées des documents" : "بيانات الوثائق" },
    { key: "ai_conversations", label: isFr ? "Historique IA" : "سجل محادثات AI" },
  ];

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="settings">
      <div className="space-y-6">
        <div>
          <Link href={`/${locale}/settings`} className="text-xs text-navy-900 hover:underline">
            ← {t7.settingsTitle}
          </Link>
          <h1 className="text-2xl font-bold text-navy-950 mt-1">{t7.sections.export}</h1>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
          {t7.exportNote}
        </div>

        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-sm font-semibold text-navy-950">
                {isFr ? "Export complet (JSON)" : "تصدير شامل لجميع البيانات (JSON)"}
              </span>
              <a
                href="/api/export?entity=all&format=json"
                download
                className="inline-flex h-9 items-center px-4 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800"
              >
                JSON
              </a>
            </div>

            <div className="divide-y divide-border">
              {entities.map((ent) => (
                <div
                  key={ent.key}
                  className="py-3 flex items-center justify-between text-sm"
                >
                  <span>{ent.label}</span>
                  <div className="flex items-center gap-3 text-xs font-medium">
                    <a
                      href={`/api/export?entity=${ent.key}&format=csv`}
                      download
                      className="text-navy-900 hover:underline"
                    >
                      CSV
                    </a>
                    <a
                      href={`/api/export?entity=${ent.key}&format=json`}
                      download
                      className="text-foreground-muted hover:underline"
                    >
                      JSON
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
