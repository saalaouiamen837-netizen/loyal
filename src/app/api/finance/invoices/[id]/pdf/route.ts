import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/server/auth/require-user";
import { getInvoiceDetail } from "@/server/finance/queries";
import { generateInvoicePdf } from "@/server/finance/pdf";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
  }
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const detail = await getInvoiceDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const [{ data: profile }, { data: ws }] = await Promise.all([
    auth.supabase.from("profiles").select("full_name").eq("id", auth.user.id).maybeSingle(),
    auth.supabase
      .from("workspace_settings")
      .select("office_name, office_address, show_office_on_invoices")
      .eq("owner_user_id", auth.user.id)
      .maybeSingle(),
  ]);

  const pdfBytes = await generateInvoicePdf({
    invoiceNumber: detail.invoice.invoice_number,
    status: detail.invoice.status,
    issueDate: detail.invoice.issue_date,
    dueDate: detail.invoice.due_date,
    lawyerName: profile?.full_name || "Avocat",
    officeName: ws?.show_office_on_invoices ? ws.office_name : null,
    officeAddress: ws?.show_office_on_invoices ? ws.office_address : null,
    clientName: detail.invoice.clients?.full_name || "Client",
    caseReference: detail.invoice.cases?.reference ?? null,
    lines: detail.invoice.line_items ?? [],
    totalTnd: detail.balance.totalTnd,
    paidTnd: detail.balance.paidTnd,
    outstandingTnd: detail.balance.outstandingTnd,
    notes: detail.invoice.notes,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${detail.invoice.invoice_number}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
