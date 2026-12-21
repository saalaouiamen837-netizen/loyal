/**
 * Live Supabase Staging Verification Script (Synthetic Data Only)
 * Run after configuring .env.local and applying all 10 migrations:
 *   node --env-file=.env.local scripts/verify-staging.mjs
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!url || !anonKey || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const anon = createClient(url, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const TABLES_21 = [
  "profiles",
  "clients",
  "cases",
  "case_events",
  "documents",
  "document_versions",
  "document_chunks",
  "tasks",
  "appointments",
  "notes",
  "notifications",
  "invoices",
  "payments",
  "ai_conversations",
  "ai_messages",
  "ai_tool_runs",
  "approval_requests",
  "audit_logs",
  "usage_records",
  "workspace_owner_lock",
  "workspace_settings",
];

async function main() {
  console.log("1. Checking all 21 tables & anon rejection...");
  for (const table of TABLES_21) {
    const { data, error } = await anon.from(table).select("*").limit(1);
    assert.ok(
      error || (Array.isArray(data) && data.length === 0),
      `Anon must not read private table ${table}`
    );
  }
  console.log("   OK: All 21 tables reject anon access.");

  console.log("2. Checking private Storage buckets...");
  const { data: buckets, error: bucketErr } = await admin.storage.listBuckets();
  assert.ifError(bucketErr);
  for (const id of ["legal-documents", "workspace-assets"]) {
    const b = buckets?.find((x) => x.id === id);
    assert.ok(b, `Bucket ${id} must exist`);
    assert.equal(b.public, false, `Bucket ${id} must be private (public=false)`);
  }
  console.log("   OK: Both buckets exist and are private.");

  console.log("3. Creating temporary synthetic test users A & B...");
  const suffix = Date.now();
  const emailA = `staging-a-${suffix}@example.tn`;
  const emailB = `staging-b-${suffix}@example.tn`;
  const pass = "SyntheticTest!2026";

  const { data: uA, error: errA } = await admin.auth.admin.createUser({
    email: emailA,
    password: pass,
    email_confirm: true,
    user_metadata: { full_name: "Staging Lawyer A", preferred_locale: "ar" },
  });
  assert.ifError(errA);

  // Temporarily remove lock if empty, test user B creation
  const { data: uB, error: errB } = await admin.auth.admin.createUser({
    email: emailB,
    password: pass,
    email_confirm: true,
    user_metadata: { full_name: "Staging Lawyer B", preferred_locale: "fr" },
  });
  assert.ifError(errB);

  try {
    const clientA = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const clientB = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    await clientA.auth.signInWithPassword({ email: emailA, password: pass });
    await clientB.auth.signInWithPassword({ email: emailB, password: pass });

    const { data: cA, error: cAErr } = await clientA
      .from("clients")
      .insert({ owner_user_id: uA.user.id, full_name: "Synthetic Client A" })
      .select("id")
      .single();
    assert.ifError(cAErr);

    // User B cannot read User A's client
    const { data: readByB } = await clientB
      .from("clients")
      .select("id")
      .eq("id", cA.id);
    assert.equal(readByB?.length ?? 0, 0, "User B must not read User A client");

    // User B cannot spoof owner_user_id = User A
    const { error: spoofErr } = await clientB
      .from("clients")
      .insert({ owner_user_id: uA.user.id, full_name: "Spoofed" });
    assert.ok(spoofErr, "Spoofing owner_user_id must fail RLS");

    // Storage isolation test
    const pathA = `${uA.user.id}/test-${suffix}/hello.pdf`;
    const { error: upErr } = await clientA.storage
      .from("legal-documents")
      .upload(pathA, Buffer.from("%PDF-1.4\n%test"), { contentType: "application/pdf" });
    assert.ifError(upErr);

    const { error: dlByBErr } = await clientB.storage
      .from("legal-documents")
      .download(pathA);
    assert.ok(dlByBErr, "User B must not download User A storage object");

    await clientA.storage.from("legal-documents").remove([pathA]);
    console.log("   OK: Live Auth, RLS, and Storage isolation passed.");
  } finally {
    await admin.auth.admin.deleteUser(uA.user.id);
    await admin.auth.admin.deleteUser(uB.user.id);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
