"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { NoteRow } from "@/server/notes/queries";
import type { ClientRow } from "@/server/clients/queries";
import type { CaseRow } from "@/server/cases/queries";
import {
  createNoteAction,
  deleteNoteAction,
  updateNoteAction,
} from "@/server/notes/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

export function NotesWorkspace({
  locale,
  notes,
  clients,
  cases,
}: {
  locale: Locale;
  notes: NoteRow[];
  clients: ClientRow[];
  cases: CaseRow[];
}) {
  const t = getPhase3Labels(locale);
  const [editing, setEditing] = useState<NoteRow | null>(null);
  const actionFn = editing ? updateNoteAction : createNoteAction;
  const [state, action, pending] = useActionState(actionFn, initialState);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <h2 className="text-base font-semibold text-navy-950">
            {editing ? t.edit : t.notes.addTitle}
          </h2>
          <form action={action} className="space-y-4">
            <ActionFeedback state={state} />
            <input type="hidden" name="locale" value={locale} />
            {editing && <input type="hidden" name="id" value={editing.id} />}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="noteClientId" className="block text-sm font-medium">
                  {t.cases.client}
                </label>
                <select
                  id="noteClientId"
                  name="clientId"
                  defaultValue={editing?.client_id ?? ""}
                  className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
                >
                  <option value="">—</option>
                  {clients.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="noteCaseId" className="block text-sm font-medium">
                  {t.cases.title}
                </label>
                <select
                  id="noteCaseId"
                  name="caseId"
                  defaultValue={editing?.case_id ?? ""}
                  className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
                >
                  <option value="">—</option>
                  {cases.map((cs) => (
                    <option key={cs.id} value={cs.id}>
                      {cs.reference}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="noteContent" className="block text-sm font-medium">
                {t.notes.content}
              </label>
              <textarea
                id="noteContent"
                name="content"
                required
                minLength={2}
                rows={3}
                defaultValue={editing?.content ?? ""}
                className="w-full p-3 rounded-lg border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? t.saving : t.save}
              </Button>
              {editing && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditing(null)}
                >
                  {t.cancel}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {notes.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="py-10 text-center text-sm text-foreground-muted">
              {t.noData}
            </CardContent>
          </Card>
        ) : (
          notes.map((note) => (
            <Card key={note.id}>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {note.clients?.full_name && (
                      <Badge variant="navy">{note.clients.full_name}</Badge>
                    )}
                    {note.cases?.reference && (
                      <Badge variant="outline">{note.cases.reference}</Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-foreground-muted">
                    {new Date(note.updated_at).toLocaleDateString(
                      locale === "ar" ? "ar-TN" : "fr-TN"
                    )}
                  </span>
                </div>

                <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                  {note.content}
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setEditing(note)}
                  >
                    {t.edit}
                  </Button>
                  <form action={deleteNoteAction}>
                    <input type="hidden" name="id" value={note.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <Button type="submit" size="sm" variant="ghost">
                      {t.delete}
                    </Button>
                  </form>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
