import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const rootDir = process.cwd();
const migrationsDir = path.join(rootDir, "supabase", "migrations");

test("AI provider policy disables paid APIs and handles unconfigured state safely", () => {
  const providersSrc = fs.readFileSync(
    path.join(rootDir, "src", "server", "ai", "providers.ts"),
    "utf8"
  );
  assert.ok(providersSrc.includes("PAID_PROVIDERS_ENABLED = false"));
  assert.ok(providersSrc.includes("no_provider_configured"));
  assert.ok(providersSrc.includes("consent_required"));
  assert.equal(providersSrc.includes("api.openai.com"), false);
  assert.equal(providersSrc.includes("api.anthropic.com"), false);
});

test("AI chat API enforces auth, prompt size limits, rate limits, and read-only tools", () => {
  const chatRoute = fs.readFileSync(
    path.join(rootDir, "src", "app", "api", "ai", "chat", "route.ts"),
    "utf8"
  );
  assert.ok(chatRoute.includes("requireAuthenticatedUser()"));
  assert.ok(chatRoute.includes("validatePromptInput"));
  assert.ok(chatRoute.includes("checkAiRateAndUsageLimits"));
  assert.ok(chatRoute.includes("retrieveAuthorizedContext"));

  const securitySrc = fs.readFileSync(
    path.join(rootDir, "src", "server", "ai", "security.ts"),
    "utf8"
  );
  assert.ok(securitySrc.includes("MAX_PROMPT_CHARS = 8000"));
  assert.ok(securitySrc.includes("<untrusted_document_evidence"));
  assert.ok(securitySrc.includes("[REDACTED_INSTRUCTION_LIKE_TEXT]"));

  const ragSrc = fs.readFileSync(
    path.join(rootDir, "src", "server", "ai", "rag.ts"),
    "utf8"
  );
  assert.ok(ragSrc.includes("ALLOWED_READ_ONLY_TOOLS"));
  assert.equal(ragSrc.includes("delete_record"), false);
});

test("live PostgreSQL executes Phase 5 RAG ownership, conversation persistence, tool runs, and approvals", async () => {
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
    const verA = crypto.randomUUID();
    const convA = crypto.randomUUID();
    const caseA = crypto.randomUUID();

    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_A]);

    await db.query(
      `INSERT INTO public.cases (id, owner_user_id, reference, case_type) VALUES ($1, $2, 'TN-2026-01', 'civil')`,
      [caseA, USER_A]
    );
    await db.query(
      `INSERT INTO public.documents (id, owner_user_id, case_id, title, mime_type, processing_status, ocr_status)
       VALUES ($1, $2, $3, 'عقد كراء تجاري', 'application/pdf', 'completed', 'not_required')`,
      [docA, USER_A, caseA]
    );
    await db.query(
      `INSERT INTO public.document_versions (id, owner_user_id, document_id, version_number, storage_path, mime_type, size_bytes)
       VALUES ($1, $2, $3, 1, $4, 'application/pdf', 1000)`,
      [verA, USER_A, docA, `${USER_A}/${docA}/v1/bail.pdf`]
    );
    await db.query(
      `INSERT INTO public.document_chunks (owner_user_id, document_id, version_id, chunk_index, page_number, content)
       VALUES ($1, $2, $3, 0, 2, 'يلتزم المكتري بدفع معين الكراء الشهري')`,
      [USER_A, docA, verA]
    );

    // RAG query retrieves User A's passage with title & page_number
    const ragRes = await db.query(
      `SELECT d.title, dc.page_number, dc.content
       FROM public.document_chunks dc
       JOIN public.documents d ON d.id = dc.document_id
       WHERE dc.content ILIKE '%الكراء%'`
    );
    assert.equal(ragRes.rows.length, 1);
    assert.equal(ragRes.rows[0].title, "عقد كراء تجاري");
    assert.equal(ragRes.rows[0].page_number, 2);

    // Conversation + Message + Tool run + Approval + Usage persistence
    await db.query(
      `INSERT INTO public.ai_conversations (id, owner_user_id, case_id, document_id, title)
       VALUES ($1, $2, $3, $4, 'تحليل عقد الكراء')`,
      [convA, USER_A, caseA, docA]
    );
    await db.query(
      `INSERT INTO public.ai_messages (owner_user_id, conversation_id, role, content, provider_name, model_name)
       VALUES ($1, $2, 'assistant', 'تم التحليل بنجاح', 'local_ollama', 'qwen2.5:7b')`,
      [USER_A, convA]
    );
    await db.query(
      `INSERT INTO public.ai_tool_runs (owner_user_id, conversation_id, tool_name, status)
       VALUES ($1, $2, 'retrieve_document_passages', 'completed')`,
      [USER_A, convA]
    );
    await db.query(
      `INSERT INTO public.approval_requests (owner_user_id, conversation_id, case_id, action_type, payload)
       VALUES ($1, $2, $3, 'create_task', '{"title":"مراجعة بند الفسخ"}'::jsonb)`,
      [USER_A, convA, caseA]
    );
    await db.query(
      `INSERT INTO public.usage_records (owner_user_id, provider_name, model_name, tokens_in, tokens_out)
       VALUES ($1, 'local_ollama', 'qwen2.5:7b', 120, 80)`,
      [USER_A]
    );
    await db.exec("COMMIT");

    // User B cannot see User A's RAG chunks, conversations, messages, or approvals
    await db.exec("BEGIN");
    await db.exec("SET LOCAL ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [USER_B]);

    assert.equal((await db.query(`SELECT id FROM public.document_chunks`)).rows.length, 0);
    assert.equal((await db.query(`SELECT id FROM public.ai_conversations`)).rows.length, 0);
    assert.equal((await db.query(`SELECT id FROM public.ai_messages`)).rows.length, 0);
    assert.equal((await db.query(`SELECT id FROM public.approval_requests`)).rows.length, 0);

    // User B cannot link a conversation to User A's document_id
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO public.ai_conversations (owner_user_id, document_id, title) VALUES ($1, $2, 'Cross-owner')`,
          [USER_B, docA]
        ),
      /row-level security policy/i
    );
    await db.exec("COMMIT");
  } finally {
    await db.close();
  }
});
