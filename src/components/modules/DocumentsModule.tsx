"use client";

import { useActionState, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase4Labels } from "@/i18n/phase4-labels";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { ClientRow } from "@/server/clients/queries";
import type { CaseRow } from "@/server/cases/queries";
import {
  uploadDocumentAction,
  uploadNewVersionAction,
} from "@/server/documents/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

export function DocumentUploadPanel({
  locale,
  clients,
  cases,
}: {
  locale: Locale;
  clients: ClientRow[];
  cases: CaseRow[];
}) {
  const t4 = getPhase4Labels(locale);
  const t3 = getPhase3Labels(locale);
  const [open, setOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [state, action, pending] = useActionState(uploadDocumentAction, initialState);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        + {t4.uploadTitle}
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-5 space-y-4 w-full">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy-950">{t4.uploadTitle}</h2>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          ✕
        </Button>
      </div>

      <form action={action} className="space-y-4">
        <ActionFeedback state={state} />
        <input type="hidden" name="locale" value={locale} />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped && fileInputRef.current) {
              const dt = new DataTransfer();
              dt.items.add(dropped);
              fileInputRef.current.files = dt.files;
              setSelectedFile(dropped);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
            isDragging
              ? "border-navy-700 bg-navy-50"
              : "border-border bg-background hover:bg-surface-muted"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            name="file"
            required
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.tif,.tiff"
            className="hidden"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          />
          <p className="text-sm font-medium text-navy-900">
            {selectedFile
              ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
              : t4.dropzoneHint}
          </p>
          <p className="text-xs text-foreground-muted mt-1">{t4.allowedFormats}</p>
        </div>

        {pending && (
          <div className="w-full h-2 rounded-full bg-surface-muted overflow-hidden">
            <div className="h-full w-2/3 bg-navy-800 animate-pulse rounded-full" />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Input id="docTitle" name="title" required minLength={2} label={t4.docTitle} />

          <div className="space-y-1.5">
            <label htmlFor="docCategory" className="block text-sm font-medium">
              {t4.category}
            </label>
            <select
              id="docCategory"
              name="category"
              defaultValue="general"
              className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
            >
              {Object.entries(t4.categories).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="docClientId" className="block text-sm font-medium">
              {t3.cases.client}
            </label>
            <select
              id="docClientId"
              name="clientId"
              defaultValue=""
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
            <label htmlFor="docCaseId" className="block text-sm font-medium">
              {t3.cases.title}
            </label>
            <select
              id="docCaseId"
              name="caseId"
              defaultValue=""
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

        <Input id="docDesc" name="description" label={t4.description} />

        <Button type="submit" disabled={pending}>
          {pending ? t4.uploading : t4.uploadBtn}
        </Button>
      </form>
    </div>
  );
}

export function NewVersionForm({
  locale,
  documentId,
}: {
  locale: Locale;
  documentId: string;
}) {
  const t4 = getPhase4Labels(locale);
  const [state, action, pending] = useActionState(
    uploadNewVersionAction,
    initialState
  );

  return (
    <form action={action} className="space-y-3">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="documentId" value={documentId} />
      <input
        type="file"
        name="file"
        required
        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.tif,.tiff"
        className="block w-full text-xs text-foreground-muted file:me-3 file:py-2 file:px-3 file:rounded-md file:border file:border-border file:bg-surface-muted file:text-xs file:font-medium"
      />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? t4.uploading : t4.newVersion}
      </Button>
    </form>
  );
}
