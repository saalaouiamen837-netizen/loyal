"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { ClientRow } from "@/server/clients/queries";
import type { CaseRow } from "@/server/cases/queries";
import {
  addCaseEventAction,
  createCaseAction,
  updateCaseAction,
} from "@/server/cases/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

export function CaseForm({
  locale,
  clients,
  caseRecord,
  onDone,
}: {
  locale: Locale;
  clients: ClientRow[];
  caseRecord?: CaseRow;
  onDone?: () => void;
}) {
  const t = getPhase3Labels(locale);
  const actionFn = caseRecord ? updateCaseAction : createCaseAction;
  const [state, action, pending] = useActionState(actionFn, initialState);

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      {caseRecord && <input type="hidden" name="id" value={caseRecord.id} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Input
          id="reference"
          name="reference"
          required
          minLength={2}
          defaultValue={caseRecord?.reference ?? ""}
          label={t.cases.reference}
        />
        <Input
          id="courtCaseNumber"
          name="courtCaseNumber"
          defaultValue={caseRecord?.court_case_number ?? ""}
          label={t.cases.courtCaseNumber}
        />
        <Input
          id="caseType"
          name="caseType"
          required
          minLength={2}
          defaultValue={caseRecord?.case_type ?? ""}
          label={t.cases.caseType}
        />
        <Input
          id="courtName"
          name="courtName"
          defaultValue={caseRecord?.court_name ?? ""}
          label={t.cases.courtName}
        />

        <div className="space-y-1.5">
          <label htmlFor="clientId" className="block text-sm font-medium text-foreground">
            {t.cases.client}
          </label>
          <select
            id="clientId"
            name="clientId"
            defaultValue={caseRecord?.client_id ?? ""}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground"
          >
            <option value="">{t.cases.noClient}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="status" className="block text-sm font-medium text-foreground">
            {t.status}
          </label>
          <select
            id="status"
            name="status"
            defaultValue={caseRecord?.status ?? "open"}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground"
          >
            <option value="open">{t.cases.statuses.open}</option>
            <option value="pending">{t.cases.statuses.pending}</option>
            <option value="closed">{t.cases.statuses.closed}</option>
            <option value="archived">{t.cases.statuses.archived}</option>
          </select>
        </div>

        <Input
          id="openedAt"
          name="openedAt"
          type="date"
          defaultValue={caseRecord?.opened_at ?? ""}
          label={t.cases.openedAt}
        />
        {caseRecord && (
          <Input
            id="closedAt"
            name="closedAt"
            type="date"
            defaultValue={caseRecord.closed_at ?? ""}
            label={t.cases.closedAt}
          />
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="caseNotes" className="block text-sm font-medium text-foreground">
          {t.cases.notes}
        </label>
        <textarea
          id="caseNotes"
          name="notes"
          rows={3}
          defaultValue={caseRecord?.notes ?? ""}
          className="w-full p-3 rounded-lg border border-border bg-surface text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-navy-700"
        />
      </div>

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.saving : t.save}
        </Button>
        {onDone && (
          <Button type="button" variant="secondary" onClick={onDone}>
            {t.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}

export function CaseCreateToggle({
  locale,
  clients,
}: {
  locale: Locale;
  clients: ClientRow[];
}) {
  const [open, setOpen] = useState(false);
  const t = getPhase3Labels(locale);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        + {t.cases.addTitle}
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
      <h2 className="text-base font-semibold text-navy-950">{t.cases.addTitle}</h2>
      <CaseForm locale={locale} clients={clients} onDone={() => setOpen(false)} />
    </div>
  );
}

export function CaseEventForm({
  locale,
  caseId,
}: {
  locale: Locale;
  caseId: string;
}) {
  const t = getPhase3Labels(locale);
  const [state, action, pending] = useActionState(addCaseEventAction, initialState);

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="caseId" value={caseId} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="eventType" className="block text-sm font-medium text-foreground">
            {t.cases.eventType}
          </label>
          <select
            id="eventType"
            name="eventType"
            defaultValue="hearing"
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground"
          >
            <option value="hearing">{t.cases.eventTypes.hearing}</option>
            <option value="filing">{t.cases.eventTypes.filing}</option>
            <option value="judgment">{t.cases.eventTypes.judgment}</option>
            <option value="procedure">{t.cases.eventTypes.procedure}</option>
            <option value="other">{t.cases.eventTypes.other}</option>
          </select>
        </div>

        <Input id="eventTitle" name="title" required minLength={2} label={t.cases.eventTitle} />
        <Input
          id="eventDate"
          name="eventDate"
          type="datetime-local"
          required
          label={t.cases.eventDate}
        />
        <Input id="courtRoom" name="courtRoom" label={t.cases.courtRoom} />
      </div>

      <Input id="outcome" name="outcome" label={t.cases.outcome} />

      <Button type="submit" disabled={pending}>
        {pending ? t.saving : t.save}
      </Button>
    </form>
  );
}
