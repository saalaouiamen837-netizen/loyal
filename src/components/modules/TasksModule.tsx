"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { ClientRow } from "@/server/clients/queries";
import type { CaseRow } from "@/server/cases/queries";
import { createTaskAction } from "@/server/tasks/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

export function TaskCreateToggle({
  locale,
  cases,
  clients,
}: {
  locale: Locale;
  cases: CaseRow[];
  clients: ClientRow[];
}) {
  const [open, setOpen] = useState(false);
  const t = getPhase3Labels(locale);
  const [state, action, pending] = useActionState(createTaskAction, initialState);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        + {t.tasks.addTitle}
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
      <h2 className="text-base font-semibold text-navy-950">{t.tasks.addTitle}</h2>
      <form action={action} className="space-y-4">
        <ActionFeedback state={state} />
        <input type="hidden" name="locale" value={locale} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            id="taskTitle"
            name="title"
            required
            minLength={2}
            label={t.tasks.taskTitle}
          />
          <div className="space-y-1.5">
            <label htmlFor="priority" className="block text-sm font-medium text-foreground">
              {t.tasks.priority}
            </label>
            <select
              id="priority"
              name="priority"
              defaultValue="medium"
              className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground"
            >
              <option value="low">{t.tasks.priorities.low}</option>
              <option value="medium">{t.tasks.priorities.medium}</option>
              <option value="high">{t.tasks.priorities.high}</option>
              <option value="urgent">{t.tasks.priorities.urgent}</option>
            </select>
          </div>
          <Input
            id="dueAt"
            name="dueAt"
            type="datetime-local"
            label={t.tasks.dueAt}
          />
          <div className="space-y-1.5">
            <label htmlFor="taskCaseId" className="block text-sm font-medium text-foreground">
              {t.cases.title}
            </label>
            <select
              id="taskCaseId"
              name="caseId"
              defaultValue=""
              className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground"
            >
              <option value="">—</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.reference}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="taskClientId" className="block text-sm font-medium text-foreground">
              {t.cases.client}
            </label>
            <select
              id="taskClientId"
              name="clientId"
              defaultValue=""
              className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground"
            >
              <option value="">—</option>
              {clients.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Input id="taskDescription" name="description" label={t.tasks.description} />

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? t.saving : t.save}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.cancel}
          </Button>
        </div>
      </form>
    </div>
  );
}
