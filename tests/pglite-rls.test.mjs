import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "supabase", "migrations");

const USER_A = "11111111-1111-1111-1111-111111111111";
const USER_B = "22222222-2222-2222-2222-222222222222";

async function bootPostgresWithMigrations() {
  const db = new PGlite();

  // Create Supabase-compatible roles and minimal auth/storage schemas
  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN BYPASSRLS;
      END IF;
    END $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE auth.users (
      id uuid PRIMARY KEY,
      email text,
      raw_user_meta_data jsonb DEFAULT '{}'::jsonb
    );

    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS uuid
    LANGUAGE sql
    STABLE
    AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;

    CREATE SCHEMA IF NOT EXISTS storage;
    CREATE TABLE storage.buckets (
      id text PRIMARY KEY,
      name text NOT NULL,
      public boolean NOT NULL DEFAULT false,
      file_size_limit bigint,
      allowed_mime_types text[]
    );
    CREATE TABLE storage.objects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      bucket_id text NOT NULL REFERENCES storage.buckets(id),
      name text NOT NULL,
      owner uuid
    );
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

    CREATE OR REPLACE FUNCTION storage.foldername(name text)
    RETURNS text[]
    LANGUAGE sql
    IMMUTABLE
    AS $$
      SELECT string_to_array(name, '/');
    $$;

    GRANT USAGE ON SCHEMA public TO authenticated, service_role;
    GRANT USAGE ON SCHEMA storage TO authenticated, service_role;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA storage TO authenticated;
  `);

  const migrationFiles = fs.readdirSync(migrationsDir).sort();
  for (const file of migrationFiles) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    await db.exec(sql);
  }

  await db.exec(`
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA storage TO authenticated;
  `);

  return db;
}

async function asUser(db, userId, fn) {
  await db.exec("BEGIN");
  try {
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [
      userId,
    ]);
    const res = await fn();
    await db.exec("COMMIT");
    return res;
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

test("live PostgreSQL executes all 4 migrations, triggers, RLS, and ownership isolation", async () => {
  const db = await bootPostgresWithMigrations();

  try {
    // 1. Verify all 21 tables (19 core + workspace_owner_lock + workspace_settings) have RLS enabled & forced
    const rlsCheck = await db.query(`
      SELECT relname, relrowsecurity, relforcerowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'
      ORDER BY relname;
    `);
    assert.equal(rlsCheck.rows.length, 21);
    for (const row of rlsCheck.rows) {
      assert.equal(row.relrowsecurity, true, `${row.relname} RLS enabled`);
      assert.equal(row.relforcerowsecurity, true, `${row.relname} RLS forced`);
    }

    // 1b. Verify workspace_owner_lock enforces atomic single-owner singleton
    // AND blocks subsequent direct auth.users inserts (GoTrue signup bypass protection)
    await db.query(
      `INSERT INTO auth.users (id, email) VALUES ('33333333-3333-3333-3333-333333333333', 'lock@example.tn')`
    );
    await db.query(
      `INSERT INTO public.workspace_owner_lock (singleton_id, owner_user_id) VALUES (true, '33333333-3333-3333-3333-333333333333')`
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.workspace_owner_lock (singleton_id, owner_user_id) VALUES (true, '33333333-3333-3333-3333-333333333333')`
        ),
      /duplicate key/i
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO auth.users (id, email) VALUES ('44444444-4444-4444-4444-444444444444', 'bypass@example.tn')`
        ),
      /Single-lawyer workspace is already initialized/i
    );
    await db.query(`DELETE FROM auth.users WHERE id = '33333333-3333-3333-3333-333333333333'`);

    // 2. Insert synthetic User A and User B into auth.users -> triggers profiles creation
    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
        ($1, 'lawyer-a@example.tn', '{"full_name":"Maître A","preferred_locale":"ar"}'::jsonb),
        ($2, 'lawyer-b@example.tn', '{"full_name":"Maître B","preferred_locale":"fr"}'::jsonb)`,
      [USER_A, USER_B]
    );

    const profilesRes = await db.query(
      `SELECT id, full_name, preferred_locale FROM public.profiles ORDER BY full_name`
    );
    assert.equal(profilesRes.rows.length, 2);
    assert.equal(profilesRes.rows[0].preferred_locale, "ar");
    assert.equal(profilesRes.rows[1].preferred_locale, "fr");

    // 3. User A creates a client, case, document, storage object, and audit log
    const clientAId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const caseAId = "aaaaaaaa-bbbb-cccc-dddd-aaaaaaaaaaaa";
    const docAId = "aaaaaaaa-1111-2222-3333-aaaaaaaaaaaa";

    await asUser(db, USER_A, async () => {
      await db.query(
        `INSERT INTO public.clients (id, owner_user_id, full_name) VALUES ($1, $2, 'Client A')`,
        [clientAId, USER_A]
      );
      await db.query(
        `INSERT INTO public.cases (id, owner_user_id, client_id, reference, case_type) VALUES ($1, $2, $3, 'CASE-A-01', 'civil')`,
        [caseAId, USER_A, clientAId]
      );
      await db.query(
        `INSERT INTO public.documents (id, owner_user_id, client_id, case_id, title, mime_type) VALUES ($1, $2, $3, $4, 'Contrat A', 'application/pdf')`,
        [docAId, USER_A, clientAId, caseAId]
      );
      await db.query(
        `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('legal-documents', $1, $2)`,
        [`${USER_A}/${docAId}/1/contrat.pdf`, USER_A]
      );
      await db.query(
        `INSERT INTO public.audit_logs (owner_user_id, action, resource_type) VALUES ($1, 'client.created', 'client')`,
        [USER_A]
      );
    });

    // 4. User B creates their own client
    const clientBId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    await asUser(db, USER_B, async () => {
      await db.query(
        `INSERT INTO public.clients (id, owner_user_id, full_name) VALUES ($1, $2, 'Client B')`,
        [clientBId, USER_B]
      );
    });

    // 5. User A can read own records, but CANNOT read User B's records
    await asUser(db, USER_A, async () => {
      const clients = await db.query(`SELECT id FROM public.clients`);
      assert.deepEqual(clients.rows.map((r) => r.id), [clientAId]);

      const readB = await db.query(`SELECT id FROM public.clients WHERE id = $1`, [
        clientBId,
      ]);
      assert.equal(readB.rows.length, 0);

      // User A cannot update or delete User B's client
      const updB = await db.query(
        `UPDATE public.clients SET full_name = 'Hacked' WHERE id = $1`,
        [clientBId]
      );
      assert.equal(updB.affectedRows, 0);

      const delB = await db.query(`DELETE FROM public.clients WHERE id = $1`, [
        clientBId,
      ]);
      assert.equal(delB.affectedRows, 0);
    });

    // 6. User B CANNOT read User A's case, document, or storage file
    await asUser(db, USER_B, async () => {
      const cases = await db.query(`SELECT id FROM public.cases`);
      assert.equal(cases.rows.length, 0);

      const docs = await db.query(`SELECT id FROM public.documents`);
      assert.equal(docs.rows.length, 0);

      const objs = await db.query(`SELECT name FROM storage.objects`);
      assert.equal(objs.rows.length, 0);
    });

    // 7. User A CANNOT spoof owner_user_id = USER_B
    await assert.rejects(
      () =>
        asUser(db, USER_A, async () => {
          await db.query(
            `INSERT INTO public.clients (owner_user_id, full_name) VALUES ($1, 'Spoofed')`,
            [USER_B]
          );
        }),
      /row-level security policy/i
    );

    // 8. User A CANNOT link their own case to User B's client_id (cross-owner FK check)
    await assert.rejects(
      () =>
        asUser(db, USER_A, async () => {
          await db.query(
            `INSERT INTO public.cases (owner_user_id, client_id, reference, case_type) VALUES ($1, $2, 'CASE-A-SPOOF', 'civil')`,
            [USER_A, clientBId]
          );
        }),
      /row-level security policy/i
    );

    // 8b. User A creates a task with priority and client_id, and CANNOT reference User B's client_id in tasks
    await asUser(db, USER_A, async () => {
      await db.query(
        `INSERT INTO public.tasks (owner_user_id, case_id, client_id, title, priority) VALUES ($1, $2, $3, 'Préparer conclusions', 'urgent')`,
        [USER_A, caseAId, clientAId]
      );
      await db.query(
        `INSERT INTO public.case_events (owner_user_id, case_id, event_type, title) VALUES ($1, $2, 'hearing', 'Audience 1')`,
        [USER_A, caseAId]
      );
      await db.query(
        `INSERT INTO public.appointments (owner_user_id, case_id, client_id, title, starts_at, ends_at) VALUES ($1, $2, $3, 'RDV Client A', now(), now() + interval '1 hour')`,
        [USER_A, caseAId, clientAId]
      );
      await db.query(
        `INSERT INTO public.notes (owner_user_id, case_id, client_id, content) VALUES ($1, $2, $3, 'Note confidentielle')`,
        [USER_A, caseAId, clientAId]
      );
    });

    await assert.rejects(
      () =>
        asUser(db, USER_A, async () => {
          await db.query(
            `INSERT INTO public.tasks (owner_user_id, client_id, title) VALUES ($1, $2, 'Cross-owner task')`,
            [USER_A, clientBId]
          );
        }),
      /row-level security policy/i
    );

    // 9. User B CANNOT upload to User A's storage folder
    await assert.rejects(
      () =>
        asUser(db, USER_B, async () => {
          await db.query(
            `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('legal-documents', $1, $2)`,
            [`${USER_A}/stolen.pdf`, USER_B]
          );
        }),
      /row-level security policy/i
    );

    // 10. Ordinary client CANNOT update or delete audit_logs
    await asUser(db, USER_A, async () => {
      const updAudit = await db.query(
        `UPDATE public.audit_logs SET action = 'tampered'`
      );
      assert.equal(updAudit.affectedRows, 0);

      const delAudit = await db.query(`DELETE FROM public.audit_logs`);
      assert.equal(delAudit.affectedRows, 0);
    });

    // 11. Unauthenticated anon role CANNOT access private records
    await db.exec("BEGIN");
    try {
      await db.exec("SET LOCAL ROLE anon");
      await assert.rejects(
        () => db.query(`SELECT id FROM public.clients`),
        /permission denied/i
      );
    } finally {
      await db.exec("ROLLBACK");
    }
  } finally {
    await db.close();
  }
});
