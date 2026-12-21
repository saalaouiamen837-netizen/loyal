"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase6Labels } from "@/i18n/phase6-labels";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { ClientRow } from "@/server/clients/queries";
import type { CaseRow } from "@/server/cases/queries";
import type { InvoiceRow } from "@/server/finance/queries";
import {
  createInvoiceAction,
  registerPaymentAction,
  updateDraftInvoiceAction,
} from "@/server/finance/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

interface EditableLine {
  description: string;
  quantity: number;
  unitPriceTnd: string;
}

export function InvoiceEditorForm({
  locale,
  clients,
  cases,
  invoice,
}: {
  locale: Locale;
  clients: ClientRow[];
  cases: CaseRow[];
  invoice?: InvoiceRow;
}) {
  const t6 = getPhase6Labels(locale);
  const t3 = getPhase3Labels(locale);
  const actionFn = invoice ? updateDraftInvoiceAction : createInvoiceAction;
  const [state, action, pending] = useActionState(actionFn, initialState);

  const [lines, setLines] = useState<EditableLine[]>(
    invoice?.line_items && invoice.line_items.length > 0
      ? invoice.line_items.map((l) => ({
          description: l.description,
          quantity: l.quantity,
          unitPriceTnd: l.unitPriceTnd,
        }))
      : [{ description: "", quantity: 1, unitPriceTnd: "0.000" }]
  );

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="space-y-5">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      {invoice && <input type="hidden" name="id" value={invoice.id} />}
      <input type="hidden" name="lineItemsJson" value={JSON.stringify(lines)} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="invClient" className="block text-sm font-medium">
            {t3.cases.client}
          </label>
          <select
            id="invClient"
            name="clientId"
            required
            defaultValue={invoice?.client_id ?? ""}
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
          <label htmlFor="invCase" className="block text-sm font-medium">
            {t3.cases.title}
          </label>
          <select
            id="invCase"
            name="caseId"
            defaultValue={invoice?.case_id ?? ""}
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

        <Input
          id="invoiceNumber"
          name="invoiceNumber"
          defaultValue={invoice?.invoice_number ?? ""}
          placeholder="FAC-2026-0001"
          label={t6.invoiceNumber}
        />
        <Input
          id="issueDate"
          name="issueDate"
          type="date"
          required
          defaultValue={invoice?.issue_date ?? today}
          label={t6.issueDate}
        />
        <Input
          id="dueDate"
          name="dueDate"
          type="date"
          defaultValue={invoice?.due_date ?? ""}
          label={t6.dueDate}
        />

        <div className="space-y-1.5">
          <label htmlFor="invStatus" className="block text-sm font-medium">
            {t3.status}
          </label>
          <select
            id="invStatus"
            name="status"
            defaultValue={invoice?.status ?? "issued"}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="draft">{t6.statuses.draft}</option>
            <option value="issued">{t6.statuses.issued}</option>
            <option value="cancelled">{t6.statuses.cancelled}</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-navy-950">{t6.lineItems}</h3>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              setLines((prev) => [
                ...prev,
                { description: "", quantity: 1, unitPriceTnd: "0.000" },
              ])
            }
          >
            + {t6.addLine}
          </Button>
        </div>

        <div className="space-y-2">
          {lines.map((line, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
            >
              <input
                type="text"
                required
                placeholder={t6.description}
                value={line.description}
                onChange={(e) => {
                  const copy = [...lines];
                  copy[idx] = { ...copy[idx], description: e.target.value };
                  setLines(copy);
                }}
                className="sm:col-span-6 h-10 px-3 rounded-lg border border-border bg-surface text-sm"
              />
              <input
                type="number"
                min={1}
                required
                placeholder={t6.qty}
                value={line.quantity}
                onChange={(e) => {
                  const copy = [...lines];
                  copy[idx] = {
                    ...copy[idx],
                    quantity: Number.parseInt(e.target.value, 10) || 1,
                  };
                  setLines(copy);
                }}
                className="sm:col-span-2 h-10 px-3 rounded-lg border border-border bg-surface text-sm"
              />
              <input
                type="text"
                required
                pattern="^\d+(\.\d{1,3})?$"
                placeholder={t6.unitPrice}
                value={line.unitPriceTnd}
                onChange={(e) => {
                  const copy = [...lines];
                  copy[idx] = { ...copy[idx], unitPriceTnd: e.target.value };
                  setLines(copy);
                }}
                className="sm:col-span-3 h-10 px-3 rounded-lg border border-border bg-surface text-sm"
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={lines.length === 1}
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                className="sm:col-span-1"
              >
                ✕
              </Button>
            </div>
          ))}
        </div>
      </div>

      <Input
        id="invNotes"
        name="notes"
        defaultValue={invoice?.notes ?? ""}
        label={t6.notes}
      />

      <Button type="submit" disabled={pending}>
        {pending ? t3.saving : invoice ? t6.updateDraft : t6.createInvoice}
      </Button>
    </form>
  );
}

export function RegisterPaymentForm({
  locale,
  invoiceId,
  outstandingTnd,
}: {
  locale: Locale;
  invoiceId: string;
  outstandingTnd: string;
}) {
  const t6 = getPhase6Labels(locale);
  const t3 = getPhase3Labels(locale);
  const [state, action, pending] = useActionState(
    registerPaymentAction,
    initialState
  );
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="invoiceId" value={invoiceId} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          id="payAmount"
          name="amountTnd"
          required
          defaultValue={outstandingTnd}
          label={t6.paymentAmount}
        />
        <Input
          id="payDate"
          name="paidAt"
          type="date"
          required
          defaultValue={today}
          label={t6.paymentDate}
        />
        <div className="space-y-1.5">
          <label htmlFor="payMethod" className="block text-sm font-medium">
            {t6.paymentMethod}
          </label>
          <select
            id="payMethod"
            name="method"
            defaultValue="bank_transfer"
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            {Object.entries(t6.methods).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <Input id="payRef" name="reference" label={t6.paymentRef} />
      </div>

      <Input id="payNotes" name="notes" label={t6.notes} />

      <Button type="submit" disabled={pending}>
        {pending ? t3.saving : t6.registerPayment}
      </Button>
    </form>
  );
}
