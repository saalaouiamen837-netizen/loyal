import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/server/auth/require-user";
import { generatePaymentReceiptPdf } from "@/server/finance/pdf";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
  }
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: payment } = await auth.supabase
    .from("payments")
    .select("*, invoices(invoice_number, clients(full_name))")
    .eq("id", id)
    .eq("owner_user_id", auth.user.id)
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  const { data: profile } = await auth.supabase
    .from("profiles")
    .select("full_name")
    .eq("id", auth.user.id)
    .maybeSingle();

  const inv = payment.invoices as unknown as {
    invoice_number?: string;
    clients?: { full_name?: string } | null;
  } | null;

  const pdfBytes = await generatePaymentReceiptPdf({
    receiptId: payment.id.slice(0, 8).toUpperCase(),
    invoiceNumber: inv?.invoice_number || "-",
    clientName: inv?.clients?.full_name || "Client",
    lawyerName: profile?.full_name || "Avocat",
    amountTnd: String(payment.amount_tnd),
    paidAt: new Date(payment.paid_at).toISOString().slice(0, 10),
    method: payment.method,
    reference: payment.reference,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="receipt-${payment.id.slice(0, 8)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
