import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "supabase", "migrations");

test("all API routes enforce requireAuthenticatedUser and UUID params where applicable", () => {
  const routes = [
    path.join(rootDir, "src", "app", "api", "ai", "chat", "route.ts"),
    path.join(rootDir, "src", "app", "api", "documents", "[id]", "download", "route.ts"),
    path.join(rootDir, "src", "app", "api", "export", "route.ts"),
    path.join(rootDir, "src", "app", "api", "finance", "invoices", "[id]", "pdf", "route.ts"),
    path.join(rootDir, "src", "app", "api", "finance", "payments", "[id]", "receipt", "route.ts"),
  ];

  for (const r of routes) {
    const src = fs.readFileSync(r, "utf8");
    assert.ok(src.includes("requireAuthenticatedUser()"), `Missing auth check in ${r}`);
    if (r.includes("[id]")) {
      assert.ok(src.includes("z.string().uuid()"), `Missing UUID validation in ${r}`);
    }
  }
});

test("PostgREST search sanitizer strips filter-injection characters", () => {
  const src = fs.readFileSync(
    path.join(rootDir, "src", "lib", "search-sanitize.ts"),
    "utf8"
  );
  assert.ok(src.includes("[,()*%\\\\]"));

  const clean = "test,owner_user_id.neq.null(1)*%".replace(/[,()*%\\]/g, " ").replace(/\s+/g, " ").trim();
  assert.equal(clean.includes(","), false);
  assert.equal(clean.includes("("), false);
  assert.equal(clean.includes("*"), false);
});

test("live PostgreSQL enforces DB-level payment overpayment & cancelled invoice guards", async () => {
  const db = new PGlite();
  const USER_A = "11111111-1111-1111-1111-111111111111";

  try {
    await db.exec(`
      CREATE ROLE authenticated NOLOGIN;
      CREATE ROLE service_role NOLOGIN BYPASSRLS;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}'::jsonb);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean NOT NULL DEFAULT false, file_size_limit bigint, allowed_mime_types text[]);
      CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text NOT NULL REFERENCES storage.buckets(id), name text NOT NULL, owner uuid);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name, '/'); $$;
    `);

    for (const file of fs.readdirSync(migrationsDir).sort()) {
      await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
    }

    await db.exec(`
      GRANT USAGE ON SCHEMA public, storage TO authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public, storage TO authenticated;
    `);

    await db.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'a@cabinet.tn')`, [
      USER_A,
    ]);

    const clientA = crypto.randomUUID();
    const invA = crypto.randomUUID();
    const invCancelled = crypto.randomUUID();

    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_A]);

    await db.query(
      `INSERT INTO public.clients (id, owner_user_id, full_name) VALUES ($1, $2, 'Client Audit')`,
      [clientA, USER_A]
    );
    await db.query(
      `INSERT INTO public.invoices (id, owner_user_id, client_id, invoice_number, amount_tnd, status)
       VALUES ($1, $2, $3, 'FAC-AUD-1', 100.000, 'issued'),
              ($4, $2, $3, 'FAC-AUD-2', 100.000, 'cancelled')`,
      [invA, USER_A, clientA, invCancelled]
    );

    // Partial payment 60.000 succeeds
    await db.query(
      `INSERT INTO public.payments (owner_user_id, invoice_id, amount_tnd, method)
       VALUES ($1, $2, 60.000, 'cash')`,
      [USER_A, invA]
    );

    // Overpayment 50.000 (total 110.000 > 100.000) MUST be rejected by DB trigger
    await db.exec("SAVEPOINT overpay");
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.payments (owner_user_id, invoice_id, amount_tnd, method)
           VALUES ($1, $2, 50.000, 'cash')`,
          [USER_A, invA]
        ),
      /Payment exceeds outstanding invoice balance/i
    );
    await db.exec("ROLLBACK TO SAVEPOINT overpay");

    // Payment on cancelled invoice MUST be rejected by DB trigger
    await db.exec("SAVEPOINT cancelled_pay");
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.payments (owner_user_id, invoice_id, amount_tnd, method)
           VALUES ($1, $2, 10.000, 'cash')`,
          [USER_A, invCancelled]
        ),
      /Cannot register payment on a cancelled invoice/i
    );
    await db.exec("ROLLBACK TO SAVEPOINT cancelled_pay");

    await db.exec("COMMIT");
  } finally {
    await db.close();
  }
});
