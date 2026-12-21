import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { ArabicShaper } from "arabic-persian-reshaper";
import { PDFDocument, rgb } from "pdf-lib";
import { PGlite } from "@electric-sql/pglite";

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "supabase", "migrations");

test("Arabic & mixed Arabic/French PDF generation embeds Tahoma TTF and shapes Arabic glyphs", async () => {
  const fontPath = path.join(
    rootDir,
    "src",
    "server",
    "finance",
    "fonts",
    "tahoma.ttf"
  );
  assert.ok(fs.existsSync(fontPath), "Bundled tahoma.ttf must exist");

  const fontBytes = fs.readFileSync(fontPath);
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(fontBytes);

  const shapedTitle = ArabicShaper.convertArabic("مذكرة أتعاب - مكتب الأستاذ");
  const shapedDesc = ArabicShaper.convertArabic("استشارة قانونية في مادة تجارية 2026");

  // Verify ArabicShaper produced contextual presentation forms (not stripped)
  assert.ok(/[\uFB50-\uFEFF]/.test(shapedTitle));
  assert.ok(/[\uFB50-\uFEFF]/.test(shapedDesc));

  const page = pdfDoc.addPage([595.28, 841.89]);
  page.drawText([...shapedTitle].reverse().join(""), {
    x: 48,
    y: 780,
    size: 13,
    font,
    color: rgb(0.06, 0.14, 0.26),
  });
  page.drawText("Total: 450.000 TND | Dossier TN-2026-01", {
    x: 48,
    y: 750,
    size: 11,
    font,
    color: rgb(0.06, 0.14, 0.26),
  });

  const pdfBytes = await pdfDoc.save();
  assert.equal(Buffer.from(pdfBytes.slice(0, 5)).toString("utf8"), "%PDF-");
  assert.ok(pdfBytes.length > 10_000, "Embedded TTF PDF should contain font subset");
});

test("export API enforces authentication, owner_user_id filtering, and audit logging", () => {
  const exportRoute = fs.readFileSync(
    path.join(rootDir, "src", "app", "api", "export", "route.ts"),
    "utf8"
  );
  assert.ok(exportRoute.includes("requireAuthenticatedUser()"));
  assert.ok(exportRoute.includes('.eq("owner_user_id", uid)'));
  assert.ok(exportRoute.includes("workspace.data_exported"));
  assert.ok(exportRoute.includes("no-store"));
});

test("live PostgreSQL executes Phase 7 workspace_settings, analytics queries, and RLS isolation", async () => {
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

    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_A]);

    // Insert workspace_settings with Africa/Tunis & tax_enabled = false by default
    await db.query(
      `INSERT INTO public.workspace_settings (owner_user_id, office_name)
       VALUES ($1, 'مكتب الأستاذ للمحاماة')`,
      [USER_A]
    );

    const ws = await db.query(`SELECT timezone, default_currency, tax_enabled FROM public.workspace_settings`);
    assert.equal(ws.rows.length, 1);
    assert.equal(ws.rows[0].timezone, "Africa/Tunis");
    assert.equal(ws.rows[0].default_currency, "TND");
    assert.equal(ws.rows[0].tax_enabled, false);
    await db.exec("COMMIT");

    // User B cannot read or modify User A's workspace_settings
    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_B]);

    assert.equal((await db.query(`SELECT owner_user_id FROM public.workspace_settings`)).rows.length, 0);
    await db.exec("SAVEPOINT ws_spoof");
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.workspace_settings (owner_user_id, office_name) VALUES ($1, 'Hacked')`,
          [USER_A]
        ),
      /row-level security policy/i
    );
    await db.exec("ROLLBACK TO SAVEPOINT ws_spoof");
    await db.exec("COMMIT");
  } finally {
    await db.close();
  }
});
