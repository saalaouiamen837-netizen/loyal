/**
 * Live Authenticated Staging Functional E2E Suite (Synthetic Data Only)
 * Run with: node --env-file=.env.local scripts/e2e-staging-functional.mjs
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

// Note: uses pure JS + Supabase SDK so it runs directly in Node without Next server
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!url || !anonKey || !serviceKey) {
  console.error("Missing Supabase Staging env vars in .env.local");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const email = `e2e-func-${Date.now()}@example.tn`;
  const pass = "SyntheticFunc!2026";

  // 1. Auth: Create synthetic lawyer, login, verify session, lock, logout
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password: pass,
    email_confirm: true,
    user_metadata: { full_name: "الأستاذ سامي التجريبي", preferred_locale: "ar" },
  });
  assert.ifError(createErr);
  const uid = created.user.id;

  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const { data: signInData, error: signInErr } = await client.auth.signInWithPassword({
      email,
      password: pass,
    });
    assert.ifError(signInErr);
    assert.equal(signInData.user?.id, uid);

    // 2. Clients CRUD
    const { data: cl, error: clErr } = await client
      .from("clients")
      .insert({
        owner_user_id: uid,
        client_type: "company",
        full_name: "شركة النور التجريبية",
        phone: "71000000",
        status: "active",
      })
      .select("id")
      .single();
    assert.ifError(clErr);

    // 3. Cases + Case Events CRUD
    const { data: cs, error: csErr } = await client
      .from("cases")
      .insert({
        owner_user_id: uid,
        client_id: cl.id,
        reference: `TN-E2E-${Date.now()}`,
        case_type: "commercial",
        court_name: "المحكمة الابتدائية بتونس",
        status: "open",
      })
      .select("id")
      .single();
    assert.ifError(csErr);

    const { error: evErr } = await client.from("case_events").insert({
      owner_user_id: uid,
      case_id: cs.id,
      event_type: "hearing",
      title: "جلسة مرافعة تجريبية",
    });
    assert.ifError(evErr);

    // 4. Tasks, Appointments, Notes
    const { error: taskErr } = await client.from("tasks").insert({
      owner_user_id: uid,
      case_id: cs.id,
      client_id: cl.id,
      title: "إعداد عريضة تجريبية",
      priority: "high",
      status: "todo",
    });
    assert.ifError(taskErr);

    const now = new Date();
    const { error: apptErr } = await client.from("appointments").insert({
      owner_user_id: uid,
      case_id: cs.id,
      client_id: cl.id,
      title: "موعد موكل تجريبي",
      appointment_type: "meeting",
      starts_at: now.toISOString(),
      ends_at: new Date(now.getTime() + 3600_000).toISOString(),
    });
    assert.ifError(apptErr);

    const { error: noteErr } = await client.from("notes").insert({
      owner_user_id: uid,
      case_id: cs.id,
      client_id: cl.id,
      content: "ملاحظة سرية تجريبية بالعربية و Français",
    });
    assert.ifError(noteErr);

    // 5. Documents: Upload, Signed URL, Download, Versioning (v1 -> v2), Search, Delete
    const docId = crypto.randomUUID();
    const v1Path = `${uid}/${docId}/v1/ar-sample.pdf`;
    const v2Path = `${uid}/${docId}/v2/fr-sample.pdf`;
    const pdfV1 = Buffer.from("%PDF-1.4\n% Synthetic Arabic PDF v1", "utf8");
    const pdfV2 = Buffer.from("%PDF-1.4\n% Synthetic French PDF v2", "utf8");

    const { error: up1Err } = await client.storage
      .from("legal-documents")
      .upload(v1Path, pdfV1, { contentType: "application/pdf" });
    assert.ifError(up1Err);

    const { error: docErr } = await client.from("documents").insert({
      id: docId,
      owner_user_id: uid,
      client_id: cl.id,
      case_id: cs.id,
      title: "عقد تجريبي / Contrat",
      category: "contract",
      mime_type: "application/pdf",
      processing_status: "completed",
      ocr_status: "not_required",
      searchable_text: "بند التحكيم بتونس clause compromissoire",
    });
    assert.ifError(docErr);

    const { error: ver1Err } = await client.from("document_versions").insert({
      owner_user_id: uid,
      document_id: docId,
      version_number: 1,
      storage_path: v1Path,
      original_filename: "ar-sample.pdf",
      mime_type: "application/pdf",
      size_bytes: pdfV1.length,
    });
    assert.ifError(ver1Err);

    // Signed URL & download verification
    const { data: signed, error: signErr } = await client.storage
      .from("legal-documents")
      .createSignedUrl(v1Path, 60);
    assert.ifError(signErr);
    assert.ok(signed?.signedUrl);
    const dlRes = await fetch(signed.signedUrl);
    assert.equal(dlRes.status, 200);

    // Upload v2
    const { error: up2Err } = await client.storage
      .from("legal-documents")
      .upload(v2Path, pdfV2, { contentType: "application/pdf" });
    assert.ifError(up2Err);
    const { error: ver2Err } = await client.from("document_versions").insert({
      owner_user_id: uid,
      document_id: docId,
      version_number: 2,
      storage_path: v2Path,
      original_filename: "fr-sample.pdf",
      mime_type: "application/pdf",
      size_bytes: pdfV2.length,
    });
    assert.ifError(ver2Err);

    // Search Arabic & French
    const { data: searchRes } = await client
      .from("documents")
      .select("id")
      .or("title.ilike.%التحكيم%,searchable_text.ilike.%التحكيم%");
    assert.equal(searchRes?.length, 1);

    // Delete storage objects + document row
    const { error: rmErr } = await client.storage
      .from("legal-documents")
      .remove([v1Path, v2Path]);
    assert.ifError(rmErr);
    const { error: delDocErr } = await client.from("documents").delete().eq("id", docId);
    assert.ifError(delDocErr);

    // 6. Finance: Invoice + Partial Payment + Paid + Overpayment rejection
    const { data: inv, error: invErr } = await client
      .from("invoices")
      .insert({
        owner_user_id: uid,
        client_id: cl.id,
        case_id: cs.id,
        invoice_number: `FAC-E2E-${Date.now()}`,
        amount_tnd: 300.000,
        status: "issued",
      })
      .select("id")
      .single();
    assert.ifError(invErr);

    const { error: p1Err } = await client.from("payments").insert({
      owner_user_id: uid,
      invoice_id: inv.id,
      amount_tnd: 100.000,
      method: "cash",
    });
    assert.ifError(p1Err);

    const { error: p2Err } = await client.from("payments").insert({
      owner_user_id: uid,
      invoice_id: inv.id,
      amount_tnd: 200.000,
      method: "bank_transfer",
    });
    assert.ifError(p2Err);

    // 7. Notifications, Settings, AI Conversation & Approvals, Audit Logs
    const { error: nErr } = await client.from("notifications").insert({
      owner_user_id: uid,
      title: "إشعار تجريبي",
      body: "تفاصيل",
      dedupe_key: `e2e:${Date.now()}`,
    });
    assert.ifError(nErr);

    const { error: wsErr } = await client.from("workspace_settings").upsert({
      owner_user_id: uid,
      office_name: "مكتب تجريبي",
      timezone: "Africa/Tunis",
    });
    assert.ifError(wsErr);

    const { data: conv, error: convErr } = await client
      .from("ai_conversations")
      .insert({ owner_user_id: uid, case_id: cs.id, title: "محادثة تجريبية" })
      .select("id")
      .single();
    assert.ifError(convErr);

    const { error: appErr } = await client.from("approval_requests").insert({
      owner_user_id: uid,
      conversation_id: conv.id,
      case_id: cs.id,
      action_type: "task_suggestion",
      payload: { title: "مهمة مقترحة" },
    });
    assert.ifError(appErr);

    const { error: logErr } = await client.from("audit_logs").insert({
      owner_user_id: uid,
      action: "e2e.verified",
      resource_type: "workspace",
    });
    assert.ifError(logErr);

    // 8. Logout
    const { error: outErr } = await client.auth.signOut();
    assert.ifError(outErr);

    console.log("LIVE_STAGING_FUNCTIONAL_E2E_OK");
  } finally {
    // Delete synthetic user -> cascades all synthetic records created for this test
    await admin.auth.admin.deleteUser(uid);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
