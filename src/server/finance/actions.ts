"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";
import {
  computeInvoiceLines,
  computeOutstandingBalance,
  parseTndToMillimes,
} from "./money";

const lineItemSchema = z.object({
  description: z.string().trim().min(1).max(300),
  quantity: z.coerce.number().int().positive().max(10000),
  unitPriceTnd: z.string().trim().regex(/^\d+(\.\d{1,3})?$/),
});

const invoiceSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  clientId: z.string().uuid(),
  caseId: z.string().uuid().optional().or(z.literal("")),
  invoiceNumber: z.string().trim().min(2).max(60).optional().or(z.literal("")),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  status: z.enum(["draft", "issued", "cancelled"]),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

const paymentSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  invoiceId: z.string().uuid(),
  amountTnd: z.string().trim().regex(/^\d+(\.\d{1,3})?$/),
  paidAt: z.string().min(1),
  method: z.enum(["cash", "bank_transfer", "check", "card_terminal", "other"]),
  reference: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

function parseLineItemsFromForm(formData: FormData) {
  const rawJson = String(formData.get("lineItemsJson") || "[]");
  const rawArr = JSON.parse(rawJson) as unknown[];
  const parsed = z.array(lineItemSchema).min(1).parse(rawArr);
  return computeInvoiceLines(parsed);
}

export async function createInvoiceAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const parsed = invoiceSchema.safeParse({
    locale,
    clientId: formData.get("clientId"),
    caseId: formData.get("caseId"),
    invoiceNumber: formData.get("invoiceNumber"),
    issueDate: formData.get("issueDate"),
    dueDate: formData.get("dueDate"),
    status: formData.get("status") || "draft",
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        locale === "fr"
          ? "Veuillez vérifier les informations de la facture."
          : "يرجى التحقق من بيانات الفاتورة.",
    };
  }

  let computed;
  try {
    computed = parseLineItemsFromForm(formData);
  } catch {
    return {
      status: "error",
      message:
        locale === "fr"
          ? "Lignes de facture invalides."
          : "بنود الفاتورة غير صالحة.",
    };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const year = new Date().getFullYear();
  const invoiceNumber =
    parsed.data.invoiceNumber ||
    `FAC-${year}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  const { data, error } = await auth.supabase
    .from("invoices")
    .insert({
      owner_user_id: auth.user.id,
      client_id: parsed.data.clientId,
      case_id: parsed.data.caseId || null,
      invoice_number: invoiceNumber,
      amount_tnd: computed.totalTnd,
      status: parsed.data.status,
      issue_date: parsed.data.issueDate,
      due_date: parsed.data.dueDate || null,
      notes: parsed.data.notes || null,
      line_items: computed.lines,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: error?.message ?? "Insert failed." };
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "invoice.created",
    resource_type: "invoice",
    resource_id: data.id,
    metadata: { invoiceNumber, amountTnd: computed.totalTnd },
  });

  revalidatePath(`/${locale}/finance`);
  revalidatePath(`/${locale}/finance/invoices`);
  redirect(`/${locale}/finance/invoices/${data.id}`);
}

export async function updateDraftInvoiceAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  const parsed = invoiceSchema.safeParse({
    locale,
    clientId: formData.get("clientId"),
    caseId: formData.get("caseId"),
    invoiceNumber: formData.get("invoiceNumber"),
    issueDate: formData.get("issueDate"),
    dueDate: formData.get("dueDate"),
    status: formData.get("status") || "draft",
    notes: formData.get("notes"),
  });

  if (!id || !parsed.success) {
    return { status: "error", message: "Invalid draft invoice payload." };
  }

  let computed;
  try {
    computed = parseLineItemsFromForm(formData);
  } catch {
    return { status: "error", message: "Invalid invoice line items." };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { data: existing } = await auth.supabase
    .from("invoices")
    .select("status")
    .eq("id", id)
    .eq("owner_user_id", auth.user.id)
    .maybeSingle();

  if (!existing || existing.status !== "draft") {
    return {
      status: "error",
      message:
        locale === "fr"
          ? "Seules les factures en brouillon peuvent être modifiées."
          : "لا يمكن تعديل الفاتورة إلا إذا كانت في حالة مسودة.",
    };
  }

  const { error } = await auth.supabase
    .from("invoices")
    .update({
      client_id: parsed.data.clientId,
      case_id: parsed.data.caseId || null,
      amount_tnd: computed.totalTnd,
      status: parsed.data.status,
      issue_date: parsed.data.issueDate,
      due_date: parsed.data.dueDate || null,
      notes: parsed.data.notes || null,
      line_items: computed.lines,
    })
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath(`/${locale}/finance/invoices/${id}`);
  revalidatePath(`/${locale}/finance/invoices`);
  return {
    status: "success",
    message:
      locale === "fr" ? "Facture mise à jour." : "تم تحديث مسودة الفاتورة.",
  };
}

export async function updateInvoiceStatusAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  const status = String(formData.get("status") || "");
  if (
    !id ||
    !["draft", "issued", "partially_paid", "paid", "overdue", "cancelled"].includes(
      status
    )
  ) {
    return;
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("invoices")
    .update({ status })
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "invoice.status_changed",
    resource_type: "invoice",
    resource_id: id,
    metadata: { status },
  });

  revalidatePath(`/${locale}/finance/invoices/${id}`);
  revalidatePath(`/${locale}/finance/invoices`);
  revalidatePath(`/${locale}/finance`);
}

export async function registerPaymentAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const locale = String(formData.get("locale") || "ar");
  const parsed = paymentSchema.safeParse({
    locale,
    invoiceId: formData.get("invoiceId"),
    amountTnd: formData.get("amountTnd"),
    paidAt: formData.get("paidAt"),
    method: formData.get("method"),
    reference: formData.get("reference"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        locale === "fr"
          ? "Veuillez vérifier les informations du paiement."
          : "يرجى التحقق من بيانات الدفعة.",
    };
  }

  const paymentMillimes = parseTndToMillimes(parsed.data.amountTnd);
  if (paymentMillimes <= 0) {
    return { status: "error", message: "Payment amount must be greater than zero." };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const [invRes, payRes] = await Promise.all([
    auth.supabase
      .from("invoices")
      .select("id, invoice_number, amount_tnd, status")
      .eq("id", parsed.data.invoiceId)
      .eq("owner_user_id", auth.user.id)
      .maybeSingle(),
    auth.supabase
      .from("payments")
      .select("amount_tnd")
      .eq("invoice_id", parsed.data.invoiceId)
      .eq("owner_user_id", auth.user.id),
  ]);

  if (!invRes.data || invRes.data.status === "cancelled") {
    return {
      status: "error",
      message: "Invoice not found or cancelled.",
    };
  }

  const balance = computeOutstandingBalance(
    invRes.data.amount_tnd,
    payRes.data ?? []
  );

  if (paymentMillimes > balance.outstandingMillimes) {
    return {
      status: "error",
      message:
        locale === "fr"
          ? `Le montant dépasse le solde restant (${balance.outstandingTnd} TND).`
          : `المبلغ يتجاوز الرصيد المتبقي (${balance.outstandingTnd} د.ت).`,
    };
  }

  const { data: paymentRow, error: payErr } = await auth.supabase
    .from("payments")
    .insert({
      owner_user_id: auth.user.id,
      invoice_id: parsed.data.invoiceId,
      amount_tnd: parsed.data.amountTnd,
      paid_at: new Date(parsed.data.paidAt).toISOString(),
      method: parsed.data.method,
      reference: parsed.data.reference || null,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (payErr || !paymentRow) {
    return { status: "error", message: payErr?.message ?? "Payment failed." };
  }

  const remainingAfter = balance.outstandingMillimes - paymentMillimes;
  const nextStatus = remainingAfter === 0 ? "paid" : "partially_paid";

  await auth.supabase
    .from("invoices")
    .update({ status: nextStatus })
    .eq("id", parsed.data.invoiceId)
    .eq("owner_user_id", auth.user.id);

  await auth.supabase.from("notifications").insert({
    owner_user_id: auth.user.id,
    channel: "in_app",
    title:
      locale === "fr"
        ? `Paiement reçu (${invRes.data.invoice_number})`
        : `تم تسجيل دفعة (${invRes.data.invoice_number})`,
    body: `${parsed.data.amountTnd} TND`,
    dedupe_key: `payment:${paymentRow.id}`,
    link_url: `/${locale}/finance/invoices/${parsed.data.invoiceId}`,
    resource_type: "invoice",
    resource_id: parsed.data.invoiceId,
  });

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "payment.registered",
    resource_type: "payment",
    resource_id: paymentRow.id,
    metadata: {
      invoiceId: parsed.data.invoiceId,
      amountTnd: parsed.data.amountTnd,
      nextStatus,
    },
  });

  revalidatePath(`/${locale}/finance`);
  revalidatePath(`/${locale}/finance/invoices/${parsed.data.invoiceId}`);
  revalidatePath(`/${locale}/finance/payments`);
  revalidatePath(`/${locale}/notifications`);
  return {
    status: "success",
    message:
      locale === "fr"
        ? "Paiement enregistré avec succès."
        : "تم تسجيل الدفعة بنجاح.",
  };
}
