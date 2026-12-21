import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "supabase", "migrations");

const EXPECTED_TABLES = [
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
];

test("all 10 single-lawyer versioned migrations exist", () => {
  const files = fs.readdirSync(migrationsDir).sort();
  assert.deepEqual(files, [
    "20261220000001_extensions_and_private_helpers.sql",
    "20261220000002_single_lawyer_schema.sql",
    "20261220000003_single_lawyer_rls.sql",
    "20261220000004_private_storage_bucket.sql",
    "20261220000005_phase3_columns_and_singleton_lock.sql",
    "20261220000006_phase4_documents_ocr_search.sql",
    "20261220000007_phase5_lexi_ai_metadata.sql",
    "20261220000008_phase6_finance_notifications.sql",
    "20261220000009_phase7_workspace_settings.sql",
    "20261220000010_phase8_security_hardening.sql",
  ]);
});

test("schema has exact 19 single-lawyer tables and no multi-tenant tables", () => {
  const schemaSql = fs.readFileSync(
    path.join(migrationsDir, "20261220000002_single_lawyer_schema.sql"),
    "utf8"
  );
  const tableMatches = [...schemaSql.matchAll(/CREATE TABLE public\.([a-z0-9_]+)/g)].map(
    (m) => m[1]
  );

  assert.deepEqual(tableMatches, EXPECTED_TABLES);
  assert.equal(schemaSql.includes("organizations"), false);
  assert.equal(schemaSql.includes("memberships"), false);
  assert.equal(schemaSql.includes("invitations"), false);
  assert.equal(schemaSql.includes("organization_id"), false);
});

test("every public table has ENABLE + FORCE RLS and auth.uid() ownership", () => {
  const rlsSql = fs.readFileSync(
    path.join(migrationsDir, "20261220000003_single_lawyer_rls.sql"),
    "utf8"
  );

  for (const tableName of EXPECTED_TABLES) {
    assert.ok(
      rlsSql.includes(`ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY;`),
      `Missing ENABLE ROW LEVEL SECURITY for public.${tableName}`
    );
    assert.ok(
      rlsSql.includes(`ALTER TABLE public.${tableName} FORCE ROW LEVEL SECURITY;`),
      `Missing FORCE ROW LEVEL SECURITY for public.${tableName}`
    );
    assert.ok(
      rlsSql.includes(`ON public.${tableName}`),
      `Missing RLS policy for public.${tableName}`
    );
  }

  assert.ok(rlsSql.includes("(SELECT auth.uid())"));
  assert.equal(rlsSql.includes("auth.role()"), false);
});

test("private storage bucket restricts paths to auth.uid()", () => {
  const storageSql = fs.readFileSync(
    path.join(migrationsDir, "20261220000004_private_storage_bucket.sql"),
    "utf8"
  );
  assert.ok(storageSql.includes("'legal-documents'"));
  assert.ok(storageSql.includes("false"));
  assert.ok(storageSql.includes("(storage.foldername(name))[1] = ((SELECT auth.uid())::text)"));
});

test("protected app layout enforces server-side auth.getUser() and service role is never in client code", () => {
  const appLayout = fs.readFileSync(
    path.join(rootDir, "src", "app", "[locale]", "(app)", "layout.tsx"),
    "utf8"
  );
  assert.ok(appLayout.includes("supabase.auth.getUser()"));

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    let results = [];
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results = results.concat(walk(fullPath));
      } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
        results.push(fullPath);
      }
    }
    return results;
  }

  const srcFiles = walk(path.join(rootDir, "src"));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf8");
    const isClient = content.includes('"use client"') || content.includes("'use client'");
    if (isClient) {
      assert.equal(
        content.includes("supabase/admin"),
        false,
        `Client file ${file} must never import supabase/admin`
      );
      assert.equal(
        content.includes("SUPABASE_SERVICE_ROLE_KEY"),
        false,
        `Client file ${file} must never reference SUPABASE_SERVICE_ROLE_KEY`
      );
    }
  }
});
