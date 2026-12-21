import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface CalendarItem {
  id: string;
  source: "appointment" | "hearing" | "task";
  title: string;
  typeLabel: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  caseId: string | null;
  clientId: string | null;
  notes: string | null;
}

export async function listCalendarItems(): Promise<CalendarItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const [apptRes, eventsRes, tasksRes] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, title, appointment_type, starts_at, ends_at, location, case_id, client_id, notes")
      .order("starts_at", { ascending: true }),
    supabase
      .from("case_events")
      .select("id, title, event_type, event_date, court_room, case_id, notes")
      .eq("event_type", "hearing")
      .order("event_date", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, title, due_at, status, case_id, client_id")
      .not("due_at", "is", null)
      .neq("status", "cancelled")
      .order("due_at", { ascending: true }),
  ]);

  const items: CalendarItem[] = [];

  for (const a of apptRes.data ?? []) {
    items.push({
      id: a.id,
      source: "appointment",
      title: a.title,
      typeLabel: a.appointment_type,
      startsAt: a.starts_at,
      endsAt: a.ends_at,
      location: a.location,
      caseId: a.case_id,
      clientId: a.client_id,
      notes: a.notes,
    });
  }

  for (const e of eventsRes.data ?? []) {
    items.push({
      id: e.id,
      source: "hearing",
      title: e.title,
      typeLabel: "hearing",
      startsAt: e.event_date,
      endsAt: null,
      location: e.court_room,
      caseId: e.case_id,
      clientId: null,
      notes: e.notes,
    });
  }

  for (const t of tasksRes.data ?? []) {
    if (!t.due_at) continue;
    items.push({
      id: t.id,
      source: "task",
      title: t.title,
      typeLabel: "deadline",
      startsAt: t.due_at,
      endsAt: null,
      location: null,
      caseId: t.case_id,
      clientId: t.client_id,
      notes: null,
    });
  }

  return items.sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
  );
}
