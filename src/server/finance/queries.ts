import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  computeOutstandingBalance,
  formatMillimesToTnd,
  parseTndToMillimes,
  type ComputedInvoiceLine,
} from "./money";

export interface InvoiceRow {
  id: string;
  client_id: string;
  case_id: string | null;
  invoice_number: string;
  amount_tnd: string;
  status: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "cancelled";
  issue_date: string;
  due_date: string | null;
  notes: string | null;
  line_items: ComputedInvoiceLine[];
  created_at: string;
  clients?: { full_name: string } | null;
  cases?: { reference: string } | null;
}

export interface PaymentRow {
  id: string;
  invoice_id: string;
  amount_tnd: string;
  paid_at: string;
  method: string;
  reference: string | null;
  notes: string | null;
  invoices?: { invoice_number: string; clients?: { full_name: string } | null } | null;
}

export async function listInvoices(params?: {
  query?: string;
  status?: string;
}): Promise<InvoiceRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let q = supabase
    .from("invoices")
    .select("*, clients(full_name), cases(reference)")
    .order("created_at", { ascending: false });

  if (params?.status && params.status !== "all") {
    q = q.eq("status", params.status);
  }
  if (params?.query && params.query.trim().length > 0) {
    q = q.ilike("invoice_number", `%${params.query.trim()}%`);
  }

  const { data } = await q;
  return (data ?? []) as InvoiceRow[];
}

export async function getInvoiceDetail(invoiceId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const [invRes, payRes] = await Promise.all([
    supabase
      .from("invoices")
      .select("*, clients(id, full_name), cases(id, reference)")
      .eq("id", invoiceId)
      .maybeSingle(),
    supabase
      .from("payments")
      .select("*")
      .eq("invoice_id", invoiceId)
      .order("paid_at", { ascending: false }),
  ]);

  if (invRes.error || !invRes.data) return null;

  const invoice = invRes.data as InvoiceRow;
  const payments = (payRes.data ?? []) as PaymentRow[];
  const balance = computeOutstandingBalance(invoice.amount_tnd, payments);

  return {
    invoice,
    payments,
    balance,
  };
}

export async function listPayments(): Promise<PaymentRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("payments")
    .select("*, invoices(invoice_number, clients(full_name))")
    .order("paid_at", { ascending: false });

  return (data ?? []) as PaymentRow[];
}

export async function getFinanceDashboard(params?: {
  from?: string;
  to?: string;
}) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      totalInvoicedTnd: "0.000",
      totalCollectedTnd: "0.000",
      outstandingTnd: "0.000",
      monthlyRevenueTnd: "0.000",
      overdueCount: 0,
      recentPayments: [] as PaymentRow[],
    };
  }

  let invQuery = supabase
    .from("invoices")
    .select("id, amount_tnd, status, issue_date, due_date")
    .neq("status", "cancelled");

  let payQuery = supabase
    .from("payments")
    .select("*, invoices(invoice_number, clients(full_name))")
    .order("paid_at", { ascending: false });

  if (params?.from) {
    invQuery = invQuery.gte("issue_date", params.from);
    payQuery = payQuery.gte("paid_at", `${params.from}T00:00:00Z`);
  }
  if (params?.to) {
    invQuery = invQuery.lte("issue_date", params.to);
    payQuery = payQuery.lte("paid_at", `${params.to}T23:59:59Z`);
  }

  const [invRes, payRes] = await Promise.all([invQuery, payQuery]);
  const invoices = invRes.data ?? [];
  const payments = (payRes.data ?? []) as PaymentRow[];

  let invoicedMillimes = 0;
  let overdueCount = 0;
  const today = new Date().toISOString().slice(0, 10);

  for (const inv of invoices) {
    invoicedMillimes += parseTndToMillimes(inv.amount_tnd);
    if (
      inv.status === "overdue" ||
      ((inv.status === "issued" || inv.status === "partially_paid") &&
        inv.due_date &&
        inv.due_date < today)
    ) {
      overdueCount++;
    }
  }

  let collectedMillimes = 0;
  let monthlyMillimes = 0;
  const currentMonth = new Date().toISOString().slice(0, 7);

  for (const p of payments) {
    const m = parseTndToMillimes(p.amount_tnd);
    collectedMillimes += m;
    if (p.paid_at.startsWith(currentMonth)) {
      monthlyMillimes += m;
    }
  }

  const outstandingMillimes = Math.max(0, invoicedMillimes - collectedMillimes);

  return {
    totalInvoicedTnd: formatMillimesToTnd(invoicedMillimes),
    totalCollectedTnd: formatMillimesToTnd(collectedMillimes),
    outstandingTnd: formatMillimesToTnd(outstandingMillimes),
    monthlyRevenueTnd: formatMillimesToTnd(monthlyMillimes),
    overdueCount,
    recentPayments: payments.slice(0, 6),
  };
}
