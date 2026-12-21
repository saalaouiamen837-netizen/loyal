"use client";

import { useActionState, useMemo, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { CalendarItem } from "@/server/calendar/queries";
import type { CaseRow } from "@/server/cases/queries";
import type { ClientRow } from "@/server/clients/queries";
import {
  createAppointmentAction,
  deleteAppointmentAction,
  updateAppointmentAction,
} from "@/server/calendar/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

function toInputLocal(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CalendarWorkspace({
  locale,
  items,
  cases,
  clients,
}: {
  locale: Locale;
  items: CalendarItem[];
  cases: CaseRow[];
  clients: ClientRow[];
}) {
  const t = getPhase3Labels(locale);
  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [editing, setEditing] = useState<CalendarItem | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const actionFn = editing ? updateAppointmentAction : createAppointmentAction;
  const [state, action, pending] = useActionState(actionFn, initialState);

  const filteredItems = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return items.filter((item) => {
      const d = new Date(item.startsAt);
      if (view === "day") {
        const endOfDay = new Date(startOfToday);
        endOfDay.setDate(endOfDay.getDate() + 1);
        return d >= startOfToday && d < endOfDay;
      }
      if (view === "week") {
        const endOfWeek = new Date(startOfToday);
        endOfWeek.setDate(endOfWeek.getDate() + 7);
        return d >= startOfToday && d < endOfWeek;
      }
      const endOfMonth = new Date(startOfToday);
      endOfMonth.setDate(endOfMonth.getDate() + 31);
      return d >= startOfToday && d < endOfMonth;
    });
  }, [items, view]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-surface p-1 gap-1">
          {(["day", "week", "month"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView(mode)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                view === mode
                  ? "bg-navy-900 text-white"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              {t.calendar.views[mode]}
            </button>
          ))}
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditing(null);
            setShowCreate((p) => !p);
          }}
        >
          + {t.calendar.addTitle}
        </Button>
      </div>

      {(showCreate || editing) && (
        <Card>
          <CardHeader>
            <CardTitle>{editing ? t.edit : t.calendar.addTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={action} className="space-y-4">
              <ActionFeedback state={state} />
              <input type="hidden" name="locale" value={locale} />
              {editing && <input type="hidden" name="id" value={editing.id} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Input
                  id="apptTitle"
                  name="title"
                  required
                  minLength={2}
                  defaultValue={editing?.title ?? ""}
                  label={t.calendar.appointmentTitle}
                />
                <div className="space-y-1.5">
                  <label htmlFor="appointmentType" className="block text-sm font-medium">
                    {t.calendar.type}
                  </label>
                  <select
                    id="appointmentType"
                    name="appointmentType"
                    defaultValue={editing?.typeLabel ?? "meeting"}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
                  >
                    <option value="hearing">{t.calendar.types.hearing}</option>
                    <option value="meeting">{t.calendar.types.meeting}</option>
                    <option value="consultation">{t.calendar.types.consultation}</option>
                    <option value="deadline">{t.calendar.types.deadline}</option>
                  </select>
                </div>
                <Input
                  id="location"
                  name="location"
                  defaultValue={editing?.location ?? ""}
                  label={t.calendar.location}
                />
                <Input
                  id="startsAt"
                  name="startsAt"
                  type="datetime-local"
                  required
                  defaultValue={toInputLocal(editing?.startsAt)}
                  label={t.calendar.startsAt}
                />
                <Input
                  id="endsAt"
                  name="endsAt"
                  type="datetime-local"
                  required
                  defaultValue={toInputLocal(editing?.endsAt ?? editing?.startsAt)}
                  label={t.calendar.endsAt}
                />
                <div className="space-y-1.5">
                  <label htmlFor="apptCaseId" className="block text-sm font-medium">
                    {t.cases.title}
                  </label>
                  <select
                    id="apptCaseId"
                    name="caseId"
                    defaultValue={editing?.caseId ?? ""}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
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
                  <label htmlFor="apptClientId" className="block text-sm font-medium">
                    {t.cases.client}
                  </label>
                  <select
                    id="apptClientId"
                    name="clientId"
                    defaultValue={editing?.clientId ?? ""}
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
              </div>

              <div className="flex items-center gap-2">
                <Button type="submit" disabled={pending}>
                  {pending ? t.saving : t.save}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditing(null);
                    setShowCreate(false);
                  }}
                >
                  {t.cancel}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="divide-y divide-border p-0">
          {filteredItems.length === 0 ? (
            <p className="py-10 px-5 text-center text-sm text-foreground-muted">
              {t.noData}
            </p>
          ) : (
            filteredItems.map((item) => (
              <div
                key={`${item.source}-${item.id}`}
                className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={item.source === "hearing" ? "navy" : "neutral"}>
                      {t.calendar.sources[item.source]}
                    </Badge>
                    <span className="font-medium text-sm text-navy-950">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-xs text-foreground-muted">
                    {new Date(item.startsAt).toLocaleString(
                      locale === "ar" ? "ar-TN" : "fr-TN"
                    )}
                    {item.location ? ` · ${item.location}` : ""}
                  </p>
                </div>

                {item.source === "appointment" && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditing(item);
                        setShowCreate(false);
                      }}
                    >
                      {t.edit}
                    </Button>
                    <form action={deleteAppointmentAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="locale" value={locale} />
                      <Button type="submit" size="sm" variant="ghost">
                        {t.delete}
                      </Button>
                    </form>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
