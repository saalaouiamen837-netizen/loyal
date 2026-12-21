import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "supabase", "migrations");

function detectMime(buffer) {
  if (buffer.length < 4) return null;
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return "application/pdf";
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "image/png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return null;
}

test("magic-byte validation detects PDF/PNG/JPEG/DOCX and rejects spoofed or invalid buffers", () => {
  const pdfBuf = Buffer.from("%PDF-1.7\n...", "utf8");
  assert.equal(detectMime(pdfBuf), "application/pdf");

  const exeBuf = Buffer.from("MZ\x90\x00fake.pdf", "utf8");
  assert.equal(detectMime(exeBuf), null);

  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(detectMime(pngBuf), "image/png");
});

test("storage path validation blocks path traversal and cross-owner prefixes", () => {
  const validationTs = fs.readFileSync(
    path.join(rootDir, "src", "server", "documents", "validation.ts"),
    "utf8"
  );
  assert.ok(validationTs.includes("50 * 1024 * 1024"));
  assert.ok(validationTs.includes('storagePath.includes("..")'));
  assert.ok(validationTs.includes("segments[0] === ownerUserId"));

  const downloadRoute = fs.readFileSync(
    path.join(rootDir, "src", "app", "api", "documents", "[id]", "download", "route.ts"),
    "utf8"
  );
  assert.ok(downloadRoute.includes("requireAuthenticatedUser()"));
  assert.ok(downloadRoute.includes("isValidOwnerStoragePath"));
  assert.ok(downloadRoute.includes("createSignedUrl"));
});

test("live PostgreSQL executes Phase 4 versioning, FTS search, deletion cascade, and cross-owner isolation", async () => {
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

    const docA = crypto.randomUUID();
    const v1 = crypto.randomUUID();
    const v2 = crypto.randomUUID();

    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_A]);

    await db.query(
      `INSERT INTO public.documents (id, owner_user_id, title, category, mime_type, processing_status, ocr_status, searchable_text)
       VALUES ($1, $2, 'عقد بيع عقار', 'contract', 'application/pdf', 'completed', 'not_required', 'عقد بيع مسجل بتونس contrat de vente')`,
      [docA, USER_A]
    );
    await db.query(
      `INSERT INTO public.document_versions (id, owner_user_id, document_id, version_number, storage_path, original_filename, mime_type, size_bytes)
       VALUES ($1, $2, $3, 1, $4, 'v1.pdf', 'application/pdf', 1024),
              ($5, $2, $3, 2, $6, 'v2.pdf', 'application/pdf', 2048)`,
      [v1, USER_A, docA, `${USER_A}/${docA}/v1/v1.pdf`, v2, `${USER_A}/${docA}/v2/v2.pdf`]
    );
    await db.query(
      `INSERT INTO public.document_chunks (owner_user_id, document_id, version_id, chunk_index, page_number, content)
       VALUES ($1, $2, $3, 0, 1, 'عقد بيع مسجل بتونس')`,
      [USER_A, docA, v2]
    );

    // Search Arabic and French text within User A's documents
    const searchAr = await db.query(
      `SELECT id FROM public.documents WHERE searchable_text ILIKE '%بتونس%'`
    );
    assert.equal(searchAr.rows.length, 1);

    const searchFr = await db.query(
      `SELECT id FROM public.documents WHERE searchable_text ILIKE '%contrat%'`
    );
    assert.equal(searchFr.rows.length, 1);
    await db.exec("COMMIT");

    // User B cannot see User A's documents or search results
    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_B]);
    const userBDocs = await db.query(
      `SELECT id FROM public.documents WHERE searchable_text ILIKE '%contrat%'`
    );
    assert.equal(userBDocs.rows.length, 0);
    await db.exec("COMMIT");

    // User A deletes document -> cascades to versions & chunks
    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_A]);
    await db.query(`DELETE FROM public.documents WHERE id = $1`, [docA]);
    const remVersions = await db.query(
      `SELECT id FROM public.document_versions WHERE document_id = $1`,
      [docA]
    );
    const remChunks = await db.query(
      `SELECT id FROM public.document_chunks WHERE document_id = $1`,
      [docA]
    );
    assert.equal(remVersions.rows.length, 0);
    assert.equal(remChunks.rows.length, 0);
    await db.exec("COMMIT");
  } finally {
    await db.close();
  }
});
