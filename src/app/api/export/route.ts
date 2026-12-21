import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/server/auth/require-user";

const EXPORTABLE_ENTITIES = [
  "clients",
  "cases",
  "tasks",
  "appointments",
  "notes",
  "invoices",
  "payments",
  "documents",
  "ai_conversations",
  "all",
] as const;

type ExportEntity = (typeof EXPORTABLE_ENTITIES)[number];

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str =
      val === null || val === undefined
        ? ""
        : typeof val === "object"
          ? JSON.stringify(val)
          : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  return [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ].join("\n");
}

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const entity = (searchParams.get("entity") || "all") as ExportEntity;
  const format = searchParams.get("format") === "csv" ? "csv" : "json";

  if (!EXPORTABLE_ENTITIES.includes(entity)) {
    return NextResponse.json({ error: "Invalid export entity" }, { status: 400 });
  }

  const uid = auth.user.id;

  const fetchEntity = async (name: Exclude<ExportEntity, "all">) => {
    const selectMap: Record<Exclude<ExportEntity, "all">, string> = {
      clients: "id, client_type, full_name, email, phone, national_id_or_rc, address, status, created_at",
      cases: "id, client_id, reference, court_case_number, case_type, court_name, status, opened_at, closed_at, created_at",
      tasks: "id, case_id, client_id, title, priority, status, due_at, created_at",
      appointments: "id, case_id, client_id, title, appointment_type, starts_at, ends_at, location, created_at",
      notes: "id, client_id, case_id, content, created_at",
      invoices: "id, client_id, case_id, invoice_number, amount_tnd, status, issue_date, due_date, created_at",
      payments: "id, invoice_id, amount_tnd, paid_at, method, reference, created_at",
      documents: "id, client_id, case_id, title, category, mime_type, processing_status, ocr_status, created_at",
      ai_conversations: "id, client_id, case_id, document_id, title, created_at",
    };

    const { data } = await auth.supabase
      .from(name)
      .select(selectMap[name])
      .eq("owner_user_id", uid)
      .order("created_at", { ascending: false });

    return (data ?? []) as unknown as Array<Record<string, unknown>>;
  };

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: uid,
    action: "workspace.data_exported",
    resource_type: "export",
    metadata: { entity, format },
  });

  if (entity === "all") {
    const keys: Array<Exclude<ExportEntity, "all">> = [
      "clients",
      "cases",
      "tasks",
      "appointments",
      "notes",
      "invoices",
      "payments",
      "documents",
      "ai_conversations",
    ];
    const entries = await Promise.all(
      keys.map(async (k) => [k, await fetchEntity(k)] as const)
    );
    const bundle = {
      exportedAt: new Date().toISOString(),
      ownerUserId: uid,
      data: Object.fromEntries(entries),
    };
    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="lexoffice-export-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const rows = await fetchEntity(entity);
  if (format === "csv") {
    const csv = "\uFEFF" + toCsv(rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="lexoffice-${entity}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return new NextResponse(JSON.stringify(rows, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lexoffice-${entity}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
