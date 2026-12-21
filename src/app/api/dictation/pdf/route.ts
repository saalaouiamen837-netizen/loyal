import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/server/auth/require-user";
import { generateDictationPdf } from "@/server/dictation/pdf";

const pdfRequestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(100_000),
  locale: z.enum(["ar", "fr"]).default("ar"),
});

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = pdfRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Title and content are required." }, { status: 400 });
  }

  const { data: profile } = await auth.supabase
    .from("profiles")
    .select("full_name")
    .eq("id", auth.user.id)
    .maybeSingle();

  const exportedAt = new Date().toLocaleDateString(
    parsed.data.locale === "fr" ? "fr-TN" : "ar-TN",
    { timeZone: "Africa/Tunis" }
  );

  const pdfBytes = await generateDictationPdf({
    title: parsed.data.title,
    content: parsed.data.content,
    lawyerName: profile?.full_name || "Avocat",
    exportedAt,
  });

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "dictation.pdf_exported",
    resource_type: "dictation",
    metadata: { locale: parsed.data.locale, charCount: parsed.data.content.length },
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="lexoffice-dictation-${new Date().toISOString().slice(0, 10)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
