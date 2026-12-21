import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { listNotes } from "@/server/notes/queries";
import { listClients } from "@/server/clients/queries";
import { listCases } from "@/server/cases/queries";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { NotesWorkspace } from "@/components/modules/NotesModule";

export default async function NotesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);

  const [notes, clients, cases] = await Promise.all([
    listNotes(sp.q),
    listClients({ status: "active" }),
    listCases(),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="notes">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{t.notes.title}</h1>
            <p className="text-sm text-foreground-muted mt-1">{t.notes.subtitle}</p>
          </div>
          <form method="GET" className="flex items-center gap-2">
            <input
              type="search"
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder={t.search}
              className="h-10 px-3 rounded-lg border border-border bg-surface text-sm"
            />
            <Button type="submit" variant="secondary">
              {t.filter}
            </Button>
          </form>
        </div>

        <NotesWorkspace
          locale={locale}
          notes={notes}
          clients={clients}
          cases={cases}
        />
      </div>
    </AppShell>
  );
}
