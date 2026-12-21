import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getDashboardSummary() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      activeClients: 0,
      openCases: 0,
      pendingTasks: 0,
      upcomingAppointments: 0,
      recentCases: [] as Array<{
        id: string;
        reference: string;
        case_type: string;
        court_name: string | null;
        status: string;
        clients?: { full_name: string } | null;
      }>,
      upcomingTasks: [] as Array<{
        id: string;
        title: string;
        due_at: string | null;
        priority: string;
      }>,
    };
  }

  const nowIso = new Date().toISOString();

  const [
    clientsCount,
    casesCount,
    tasksCount,
    apptsCount,
    recentCasesRes,
    upcomingTasksRes,
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    supabase
      .from("cases")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "pending"]),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .in("status", ["todo", "in_progress"]),
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .gte("starts_at", nowIso),
    supabase
      .from("cases")
      .select("id, reference, case_type, court_name, status, clients(full_name)")
      .order("updated_at", { ascending: false })
      .limit(5),
    supabase
      .from("tasks")
      .select("id, title, due_at, priority")
      .in("status", ["todo", "in_progress"])
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(5),
  ]);

  return {
    activeClients: clientsCount.count ?? 0,
    openCases: casesCount.count ?? 0,
    pendingTasks: tasksCount.count ?? 0,
    upcomingAppointments: apptsCount.count ?? 0,
    recentCases: (recentCasesRes.data ?? []) as unknown as Array<{
      id: string;
      reference: string;
      case_type: string;
      court_name: string | null;
      status: string;
      clients?: { full_name: string } | null;
    }>,
    upcomingTasks: (upcomingTasksRes.data ?? []) as Array<{
      id: string;
      title: string;
      due_at: string | null;
      priority: string;
    }>,
  };
}
