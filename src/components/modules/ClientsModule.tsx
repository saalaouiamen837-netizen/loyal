"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { ClientRow } from "@/server/clients/queries";
import { createClientAction, updateClientAction } from "@/server/clients/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

export function ClientForm({
  locale,
  client,
  onDone,
}: {
  locale: Locale;
  client?: ClientRow;
  onDone?: () => void;
}) {
  const t = getPhase3Labels(locale);
  const actionFn = client ? updateClientAction : createClientAction;
  const [state, action, pending] = useActionState(actionFn, initialState);

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      {client && <input type="hidden" name="id" value={client.id} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="clientType" className="block text-sm font-medium text-foreground">
            {t.clients.clientType}
          </label>
          <select
            id="clientType"
            name="clientType"
            defaultValue={client?.client_type ?? "individual"}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-foreground"
          >
            <option value="individual">{t.clients.individual}</option>
            <option value="company">{t.clients.company}</option>
          </select>
        </div>

        <Input
          id="fullName"
          name="fullName"
          required
          minLength={2}
          defaultValue={client?.full_name ?? ""}
          label={t.clients.fullName}
        />
        <Input
          id="phone"
          name="phone"
          defaultValue={client?.phone ?? ""}
          label={t.clients.phone}
        />
        <Input
          id="email"
          name="email"
          type="email"
          defaultValue={client?.email ?? ""}
          label={t.clients.email}
        />
        <Input
          id="nationalIdOrRc"
          name="nationalIdOrRc"
          defaultValue={client?.national_id_or_rc ?? ""}
          label={t.clients.nationalId}
        />
        <Input
          id="address"
          name="address"
          defaultValue={client?.address ?? ""}
          label={t.clients.address}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="notes" className="block text-sm font-medium text-foreground">
          {t.clients.notes}
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          defaultValue={client?.notes ?? ""}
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

export function ClientCreateToggle({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  const t = getPhase3Labels(locale);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        + {t.clients.addTitle}
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy-950">{t.clients.addTitle}</h2>
      </div>
      <ClientForm locale={locale} onDone={() => setOpen(false)} />
    </div>
  );
}
