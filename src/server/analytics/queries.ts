import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatMillimesToTnd, parseTndToMillimes } from "@/server/finance/money";

export async function getAnalyticsData(params?: { from?: string; to?: string }) {
  const supabase = await createSupabaseServerClient();
  const empty = {
    practice: {
      totalClients: 0,
      activeClients: 0,
      archivedClients: 0,
      totalCases: 0,
      recentCasesCount: 0,
      upcomingAppointments: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      recentDocumentsCount: 0,
    },
    financial: {
      totalInvoicedTnd: "0.000",
      totalCollectedTnd: "0.000",
      outstandingTnd: "0.000",
      overdueInvoices: 0,
      monthlySeries: [] as Array<{ month: string; invoiced: number; collected: number }>,
    },
    workload: {
      casesByStatus: [] as Array<{ label: string; count: number }>,
      casesByType: [] as Array<{ label: string; count: number }>,
      tasksCompleted: 0,
      tasksPending: 0,
      docOcrStats: [] as Array<{ label: string; count: number }>,
    },
  };

  if (!supabase) return empty;

  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  let invQuery = supabase
    .from("invoices")
    .select("amount_tnd, status, issue_date, due_date")
    .neq("status", "cancelled");
  let payQuery = supabase.from("payments").select("amount_tnd, paid_at");

  if (params?.from) {
    invQuery = invQuery.gte("issue_date", params.from);
    payQuery = payQuery.gte("paid_at", `${params.from}T00:00:00Z`);
  }
  if (params?.to) {
    invQuery = invQuery.lte("issue_date", params.to);
    payQuery = payQuery.lte("paid_at", `${params.to}T23:59:59Z`);
  }

  const [clientsRes, casesRes, tasksRes, apptsRes, docsRes, invRes, payRes] =
    await Promise.all([
      supabase.from("clients").select("id, status"),
      supabase.from("cases").select("id, status, case_type, opened_at"),
      supabase.from("tasks").select("id, status, due_at"),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .gte("starts_at", nowIso),
      supabase.from("documents").select("id, ocr_status, created_at"),
      invQuery,
      payQuery,
    ]);

  const clients = clientsRes.data ?? [];
  const activeClients = clients.filter((c) => c.status === "active").length;
  const archivedClients = clients.filter((c) => c.status === "archived").length;

  const cases = casesRes.data ?? [];
  const recentCasesCount = cases.filter(
    (c) => c.opened_at >= thirtyDaysAgo.slice(0, 10)
  ).length;

  const statusMap = new Map<string, number>();
  const typeMap = new Map<string, number>();
  for (const c of cases) {
    statusMap.set(c.status, (statusMap.get(c.status) ?? 0) + 1);
    typeMap.set(c.case_type, (typeMap.get(c.case_type) ?? 0) + 1);
  }

  const tasks = tasksRes.data ?? [];
  const tasksCompleted = tasks.filter((t) => t.status === "done").length;
  const tasksPending = tasks.filter(
    (t) => t.status === "todo" || t.status === "in_progress"
  ).length;
  const overdueTasks = tasks.filter(
    (t) =>
      (t.status === "todo" || t.status === "in_progress") &&
      t.due_at &&
      t.due_at < nowIso
  ).length;

  const docs = docsRes.data ?? [];
  const recentDocumentsCount = docs.filter((d) => d.created_at >= thirtyDaysAgo).length;
  const ocrMap = new Map<string, number>();
  for (const d of docs) {
    ocrMap.set(d.ocr_status, (ocrMap.get(d.ocr_status) ?? 0) + 1);
  }

  const monthlyMap = new Map<string, { invoicedM: number; collectedM: number }>();
  let totalInvoicedM = 0;
  let overdueInvoices = 0;

  for (const inv of invRes.data ?? []) {
    const m = parseTndToMillimes(inv.amount_tnd);
    totalInvoicedM += m;
    const month = String(inv.issue_date).slice(0, 7);
    const cur = monthlyMap.get(month) ?? { invoicedM: 0, collectedM: 0 };
    cur.invoicedM += m;
    monthlyMap.set(month, cur);

    if (
      inv.status === "overdue" ||
      ((inv.status === "issued" || inv.status === "partially_paid") &&
        inv.due_date &&
        inv.due_date < today)
    ) {
      overdueInvoices++;
    }
  }

  let totalCollectedM = 0;
  for (const p of payRes.data ?? []) {
    const m = parseTndToMillimes(p.amount_tnd);
    totalCollectedM += m;
    const month = String(p.paid_at).slice(0, 7);
    const cur = monthlyMap.get(month) ?? { invoicedM: 0, collectedM: 0 };
    cur.collectedM += m;
    monthlyMap.set(month, cur);
  }

  const monthlySeries = [...monthlyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, v]) => ({
      month,
      invoiced: Number((v.invoicedM / 1000).toFixed(3)),
      collected: Number((v.collectedM / 1000).toFixed(3)),
    }));

  return {
    practice: {
      totalClients: clients.length,
      activeClients,
      archivedClients,
      totalCases: cases.length,
      recentCasesCount,
      upcomingAppointments: apptsRes.count ?? 0,
      pendingTasks: tasksPending,
      overdueTasks,
      recentDocumentsCount,
    },
    financial: {
      totalInvoicedTnd: formatMillimesToTnd(totalInvoicedM),
      totalCollectedTnd: formatMillimesToTnd(totalCollectedM),
      outstandingTnd: formatMillimesToTnd(Math.max(0, totalInvoicedM - totalCollectedM)),
      overdueInvoices,
      monthlySeries,
    },
    workload: {
      casesByStatus: [...statusMap.entries()].map(([label, count]) => ({ label, count })),
      casesByType: [...typeMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([label, count]) => ({ label, count })),
      tasksCompleted,
      tasksPending,
      docOcrStats: [...ocrMap.entries()].map(([label, count]) => ({ label, count })),
    },
  };
}
