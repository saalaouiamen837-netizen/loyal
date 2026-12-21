import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { PGlite } from "@electric-sql/pglite";

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "supabase", "migrations");

function parseTndToMillimes(value) {
  const raw = String(value).trim();
  const [whole, frac = ""] = raw.split(".");
  return Number(BigInt(whole) * BigInt(1000) + BigInt(frac.padEnd(3, "0").slice(0, 3)));
}

function formatMillimesToTnd(millimes) {
  const whole = Math.floor(millimes / 1000);
  const frac = String(millimes % 1000).padStart(3, "0");
  return `${whole}.${frac}`;
}

test("integer-millimes arithmetic avoids IEEE-754 floating-point drift", () => {
  const a = parseTndToMillimes("0.100");
  const b = parseTndToMillimes("0.200");
  assert.equal(formatMillimesToTnd(a + b), "0.300");

  const line1 = 3 * parseTndToMillimes("125.335"); // 376.005
  const line2 = 2 * parseTndToMillimes("50.005");  // 100.010
  const total = line1 + line2;                     // 476.015
  assert.equal(formatMillimesToTnd(total), "476.015");

  const pay1 = parseTndToMillimes("200.005");
  const pay2 = parseTndToMillimes("100.000");
  assert.equal(formatMillimesToTnd(total - (pay1 + pay2)), "176.010");
});

test("pdf-lib generates valid %PDF- invoice and receipt bytes", async () => {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  page.drawText("FAC-2026-0001 - 476.015 TND", { x: 48, y: 780, size: 12, font });
  const bytes = await pdfDoc.save();
  assert.ok(bytes.length > 500);
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString("utf8"), "%PDF-");
});

test("live PostgreSQL executes Phase 6 invoices, partial payments, dedupe notifications, and RLS isolation", async () => {
  const db = new PGlite();
  const USER_A = "11111111-1111-1111-1111-111111111111";
  const USER_B = "22222222-2222-2222-2222-222222222222";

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

    await db.query(
      `INSERT INTO auth.users (id, email) VALUES ($1, 'a@cabinet.tn'), ($2, 'b@cabinet.tn')`,
      [USER_A, USER_B]
    );

    const clientA = crypto.randomUUID();
    const invA = crypto.randomUUID();

    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_A]);

    await db.query(
      `INSERT INTO public.clients (id, owner_user_id, full_name) VALUES ($1, $2, 'Client Finance A')`,
      [clientA, USER_A]
    );

    // Create draft invoice, then update, then issue
    await db.query(
      `INSERT INTO public.invoices (id, owner_user_id, client_id, invoice_number, amount_tnd, status)
       VALUES ($1, $2, $3, 'FAC-2026-001', 500.000, 'draft')`,
      [invA, USER_A, clientA]
    );

    // Duplicate invoice_number for same user must fail
    await db.exec("SAVEPOINT dup_inv");
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.invoices (owner_user_id, client_id, invoice_number, amount_tnd, status)
           VALUES ($1, $2, 'FAC-2026-001', 100.000, 'draft')`,
          [USER_A, clientA]
        ),
      /duplicate key/i
    );
    await db.exec("ROLLBACK TO SAVEPOINT dup_inv");

    // Partial & multiple payments
    await db.query(
      `INSERT INTO public.payments (owner_user_id, invoice_id, amount_tnd, method)
       VALUES ($1, $2, 200.000, 'cash'), ($1, $2, 300.000, 'bank_transfer')`,
      [USER_A, invA]
    );
    await db.query(
      `UPDATE public.invoices SET status = 'paid' WHERE id = $1`,
      [invA]
    );

    const paySum = await db.query(
      `SELECT SUM(amount_tnd)::text AS total_paid FROM public.payments WHERE invoice_id = $1`,
      [invA]
    );
    assert.equal(paySum.rows[0].total_paid, "500.000");

    // Idempotent notification deduplication
    await db.query(
      `INSERT INTO public.notifications (owner_user_id, title, body, dedupe_key)
       VALUES ($1, 'Overdue', 'FAC-2026-001', 'overdue:1')
       ON CONFLICT (owner_user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
      [USER_A]
    );
    await db.query(
      `INSERT INTO public.notifications (owner_user_id, title, body, dedupe_key)
       VALUES ($1, 'Overdue', 'FAC-2026-001', 'overdue:1')
       ON CONFLICT (owner_user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
      [USER_A]
    );
    const notifCount = await db.query(`SELECT id FROM public.notifications`);
    assert.equal(notifCount.rows.length, 1);
    await db.exec("COMMIT");

    // User B cannot see User A's invoices, payments, notifications, or link to User A's client/invoice
    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_B]);

    assert.equal((await db.query(`SELECT id FROM public.invoices`)).rows.length, 0);
    assert.equal((await db.query(`SELECT id FROM public.payments`)).rows.length, 0);
    assert.equal((await db.query(`SELECT id FROM public.notifications`)).rows.length, 0);

    await db.exec("SAVEPOINT fk_inv");
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.invoices (owner_user_id, client_id, invoice_number, amount_tnd)
           VALUES ($1, $2, 'FAC-B-SPOOF', 100.000)`,
          [USER_B, clientA]
        ),
      /row-level security policy/i
    );
    await db.exec("ROLLBACK TO SAVEPOINT fk_inv");

    await db.exec("SAVEPOINT fk_pay");
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.payments (owner_user_id, invoice_id, amount_tnd, method)
           VALUES ($1, $2, 50.000, 'cash')`,
          [USER_B, invA]
        ),
      /row-level security policy|Cross-owner payment rejected/i
    );
    await db.exec("ROLLBACK TO SAVEPOINT fk_pay");
    await db.exec("COMMIT");
  } finally {
    await db.close();
  }
});
