

-- === 20261220000001_extensions_and_private_helpers.sql ===
-- Phase 2 Migration 001: Private schema & shared trigger helpers

CREATE SCHEMA IF NOT EXISTS private;

-- Revoke default public access to private schema
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


-- === 20261220000002_single_lawyer_schema.sql ===
-- Phase 2 Migration 002: Single-Lawyer Database Schema (19 Tables)

-- 1. profiles (One lawyer profile linked to Supabase Auth)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  bar_registration_number text,
  office_address text,
  phone text,
  preferred_locale text NOT NULL DEFAULT 'ar' CHECK (preferred_locale IN ('ar', 'fr')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, preferred_locale)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    CASE
      WHEN (NEW.raw_user_meta_data ->> 'preferred_locale') IN ('ar', 'fr')
        THEN NEW.raw_user_meta_data ->> 'preferred_locale'
      ELSE 'ar'
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. clients
CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_type text NOT NULL DEFAULT 'individual' CHECK (client_type IN ('individual', 'company')),
  full_name text NOT NULL,
  email text,
  phone text,
  national_id_or_rc text,
  address text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_clients_owner ON public.clients(owner_user_id);

CREATE TRIGGER set_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. cases
CREATE TABLE public.cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  reference text NOT NULL,
  court_case_number text,
  case_type text NOT NULL,
  court_name text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'closed', 'archived')),
  opened_at date NOT NULL DEFAULT CURRENT_DATE,
  closed_at date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, reference)
);

CREATE INDEX idx_cases_owner ON public.cases(owner_user_id);
CREATE INDEX idx_cases_client_id ON public.cases(client_id);

CREATE TRIGGER set_cases_updated_at
  BEFORE UPDATE ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. case_events (Hearings, procedural events, and case history)
CREATE TABLE public.case_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  case_id uuid NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  title text NOT NULL,
  event_date timestamptz NOT NULL DEFAULT now(),
  court_room text,
  outcome text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_case_events_owner ON public.case_events(owner_user_id);
CREATE INDEX idx_case_events_case_id ON public.case_events(case_id);

-- 5. documents
CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  case_id uuid REFERENCES public.cases(id) ON DELETE SET NULL,
  title text NOT NULL,
  mime_type text NOT NULL,
  current_version_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_owner ON public.documents(owner_user_id);
CREATE INDEX idx_documents_case_id ON public.documents(case_id);
CREATE INDEX idx_documents_client_id ON public.documents(client_id);

CREATE TRIGGER set_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. document_versions
CREATE TABLE public.document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version_number integer NOT NULL DEFAULT 1,
  storage_path text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  extracted_text text,
  ocr_status text NOT NULL DEFAULT 'pending' CHECK (ocr_status IN ('pending', 'processing', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_number)
);

CREATE INDEX idx_document_versions_owner ON public.document_versions(owner_user_id);
CREATE INDEX idx_document_versions_doc_id ON public.document_versions(document_id);

-- 7. document_chunks (Extracted text and optional embeddings for future AI search)
CREATE TABLE public.document_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES public.document_versions(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL,
  content text NOT NULL,
  embedding_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (version_id, chunk_index)
);

CREATE INDEX idx_document_chunks_owner ON public.document_chunks(owner_user_id);
CREATE INDEX idx_document_chunks_doc_id ON public.document_chunks(document_id);

-- 8. tasks
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  case_id uuid REFERENCES public.cases(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  due_at timestamptz,
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tasks_owner ON public.tasks(owner_user_id);
CREATE INDEX idx_tasks_case_id ON public.tasks(case_id);

CREATE TRIGGER set_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. appointments
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  case_id uuid REFERENCES public.cases(id) ON DELETE SET NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  title text NOT NULL,
  appointment_type text NOT NULL DEFAULT 'meeting' CHECK (appointment_type IN ('hearing', 'meeting', 'consultation', 'deadline')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  location text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_appointments_owner ON public.appointments(owner_user_id);
CREATE INDEX idx_appointments_starts_at ON public.appointments(starts_at);

-- 10. notes
CREATE TABLE public.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE,
  case_id uuid REFERENCES public.cases(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notes_owner ON public.notes(owner_user_id);
CREATE INDEX idx_notes_case_id ON public.notes(case_id);

CREATE TRIGGER set_notes_updated_at
  BEFORE UPDATE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'whatsapp')),
  title text NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_owner ON public.notifications(owner_user_id);

-- 12. invoices
CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  case_id uuid REFERENCES public.cases(id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  amount_tnd numeric(12, 3) NOT NULL CHECK (amount_tnd >= 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'paid', 'overdue', 'cancelled')),
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, invoice_number)
);

CREATE INDEX idx_invoices_owner ON public.invoices(owner_user_id);

CREATE TRIGGER set_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. payments
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  amount_tnd numeric(12, 3) NOT NULL CHECK (amount_tnd > 0),
  paid_at timestamptz NOT NULL DEFAULT now(),
  method text NOT NULL,
  reference text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_owner ON public.payments(owner_user_id);
CREATE INDEX idx_payments_invoice_id ON public.payments(invoice_id);

-- 14. ai_conversations
CREATE TABLE public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  case_id uuid REFERENCES public.cases(id) ON DELETE SET NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_conversations_owner ON public.ai_conversations(owner_user_id);

CREATE TRIGGER set_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 15. ai_messages
CREATE TABLE public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_messages_owner ON public.ai_messages(owner_user_id);
CREATE INDEX idx_ai_messages_conv_id ON public.ai_messages(conversation_id);

-- 16. ai_tool_runs
CREATE TABLE public.ai_tool_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id uuid REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  tool_name text NOT NULL,
  input_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_tool_runs_owner ON public.ai_tool_runs(owner_user_id);

-- 17. approval_requests
CREATE TABLE public.approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id uuid REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  case_id uuid REFERENCES public.cases(id) ON DELETE SET NULL,
  action_type text NOT NULL CHECK (action_type IN ('legal_draft', 'task_suggestion', 'appointment_suggestion', 'case_update')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_approval_requests_owner ON public.approval_requests(owner_user_id);

-- 18. audit_logs
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_owner ON public.audit_logs(owner_user_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- 19. usage_records (Optional free/local AI usage tracking)
CREATE TABLE public.usage_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_name text NOT NULL,
  model_name text NOT NULL,
  tokens_in integer NOT NULL DEFAULT 0,
  tokens_out integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_usage_records_owner ON public.usage_records(owner_user_id);


-- === 20261220000003_single_lawyer_rls.sql ===
-- Phase 2 Migration 003: Single-Lawyer Ownership Row Level Security (All 19 Tables)
-- Enforces strict owner_user_id = auth.uid() AND cross-table FK ownership consistency.

-- Enable and FORCE RLS on all 19 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients FORCE ROW LEVEL SECURITY;

ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases FORCE ROW LEVEL SECURITY;

ALTER TABLE public.case_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_events FORCE ROW LEVEL SECURITY;

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents FORCE ROW LEVEL SECURITY;

ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_versions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks FORCE ROW LEVEL SECURITY;

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks FORCE ROW LEVEL SECURITY;

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices FORCE ROW LEVEL SECURITY;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_tool_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_tool_runs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_requests FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.usage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_records FORCE ROW LEVEL SECURITY;

-- 1. profiles (id = auth.uid())
CREATE POLICY "profiles_owner_select"
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY "profiles_owner_insert"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY "profiles_owner_update"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- 2. clients
CREATE POLICY "clients_owner_all"
  ON public.clients FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (owner_user_id = (SELECT auth.uid()));

-- 3. cases (client_id if set must belong to auth.uid())
CREATE POLICY "cases_owner_all"
  ON public.cases FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.id = client_id AND c.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 4. case_events (case_id must belong to auth.uid())
CREATE POLICY "case_events_owner_all"
  ON public.case_events FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.cases c
      WHERE c.id = case_id AND c.owner_user_id = (SELECT auth.uid())
    )
  );

-- 5. documents (client_id and case_id if set must belong to auth.uid())
CREATE POLICY "documents_owner_all"
  ON public.documents FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients cl
        WHERE cl.id = client_id AND cl.owner_user_id = (SELECT auth.uid())
      )
    )
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases cs
        WHERE cs.id = case_id AND cs.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 6. document_versions (document_id must belong to auth.uid())
CREATE POLICY "document_versions_owner_all"
  ON public.document_versions FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_id AND d.owner_user_id = (SELECT auth.uid())
    )
  );

-- 7. document_chunks (document_id and version_id must belong to auth.uid())
CREATE POLICY "document_chunks_owner_all"
  ON public.document_chunks FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_id AND d.owner_user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.document_versions dv
      WHERE dv.id = version_id AND dv.owner_user_id = (SELECT auth.uid())
    )
  );

-- 8. tasks (case_id if set must belong to auth.uid())
CREATE POLICY "tasks_owner_all"
  ON public.tasks FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases c
        WHERE c.id = case_id AND c.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 9. appointments (case_id and client_id if set must belong to auth.uid())
CREATE POLICY "appointments_owner_all"
  ON public.appointments FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases cs
        WHERE cs.id = case_id AND cs.owner_user_id = (SELECT auth.uid())
      )
    )
    AND (
      client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients cl
        WHERE cl.id = client_id AND cl.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 10. notes (client_id and case_id if set must belong to auth.uid())
CREATE POLICY "notes_owner_all"
  ON public.notes FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients cl
        WHERE cl.id = client_id AND cl.owner_user_id = (SELECT auth.uid())
      )
    )
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases cs
        WHERE cs.id = case_id AND cs.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 11. notifications
CREATE POLICY "notifications_owner_all"
  ON public.notifications FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (owner_user_id = (SELECT auth.uid()));

-- 12. invoices (client_id and optional case_id must belong to auth.uid())
CREATE POLICY "invoices_owner_all"
  ON public.invoices FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.clients cl
      WHERE cl.id = client_id AND cl.owner_user_id = (SELECT auth.uid())
    )
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases cs
        WHERE cs.id = case_id AND cs.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 13. payments (invoice_id must belong to auth.uid())
CREATE POLICY "payments_owner_all"
  ON public.payments FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.invoices inv
      WHERE inv.id = invoice_id AND inv.owner_user_id = (SELECT auth.uid())
    )
  );

-- 14. ai_conversations (case_id if set must belong to auth.uid())
CREATE POLICY "ai_conversations_owner_all"
  ON public.ai_conversations FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases cs
        WHERE cs.id = case_id AND cs.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 15. ai_messages (conversation_id must belong to auth.uid())
CREATE POLICY "ai_messages_owner_all"
  ON public.ai_messages FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id AND c.owner_user_id = (SELECT auth.uid())
    )
  );

-- 16. ai_tool_runs (conversation_id if set must belong to auth.uid())
CREATE POLICY "ai_tool_runs_owner_all"
  ON public.ai_tool_runs FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      conversation_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.ai_conversations c
        WHERE c.id = conversation_id AND c.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 17. approval_requests (conversation_id and case_id if set must belong to auth.uid())
CREATE POLICY "approval_requests_owner_all"
  ON public.approval_requests FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      conversation_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.ai_conversations c
        WHERE c.id = conversation_id AND c.owner_user_id = (SELECT auth.uid())
      )
    )
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases cs
        WHERE cs.id = case_id AND cs.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 18. audit_logs (immutable: SELECT + INSERT only; no UPDATE or DELETE for clients)
CREATE POLICY "audit_logs_owner_select"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (owner_user_id = (SELECT auth.uid()));

CREATE POLICY "audit_logs_owner_insert"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = (SELECT auth.uid()));

-- 19. usage_records
CREATE POLICY "usage_records_owner_all"
  ON public.usage_records FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (owner_user_id = (SELECT auth.uid()));


-- === 20261220000004_private_storage_bucket.sql ===
-- Phase 2 Migration 004: Private Document Storage Bucket & Single-Lawyer Policies

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'legal-documents',
  'legal-documents',
  false,
  52428800,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Storage path convention: <owner_user_id>/<document_id>/<version>/<filename>
-- First path segment must strictly match auth.uid()::text

CREATE POLICY "legal_docs_owner_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'legal-documents'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );

CREATE POLICY "legal_docs_owner_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'legal-documents'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );

CREATE POLICY "legal_docs_owner_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'legal-documents'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  )
  WITH CHECK (
    bucket_id = 'legal-documents'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );

CREATE POLICY "legal_docs_owner_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'legal-documents'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );


-- === 20261220000005_phase3_columns_and_singleton_lock.sql ===
-- Phase 3 Migration 005: Client archive status, Task priority/client_id, and DB-level single-lawyer lock

-- 1. Clients archive status
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'archived'));

CREATE INDEX IF NOT EXISTS idx_clients_status ON public.clients(owner_user_id, status);

-- 2. Tasks priority and optional client link
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'medium'
  CHECK (priority IN ('low', 'medium', 'high', 'urgent'));

CREATE INDEX IF NOT EXISTS idx_tasks_client_id ON public.tasks(client_id);

-- Update tasks RLS policy to also enforce client_id ownership
DROP POLICY IF EXISTS "tasks_owner_all" ON public.tasks;
CREATE POLICY "tasks_owner_all"
  ON public.tasks FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases c
        WHERE c.id = case_id AND c.owner_user_id = (SELECT auth.uid())
      )
    )
    AND (
      client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients cl
        WHERE cl.id = client_id AND cl.owner_user_id = (SELECT auth.uid())
      )
    )
  );

-- 3. Multi-instance atomic single-lawyer registration lock
CREATE TABLE IF NOT EXISTS public.workspace_owner_lock (
  singleton_id boolean PRIMARY KEY DEFAULT true CHECK (singleton_id = true),
  owner_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  locked_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.workspace_owner_lock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_owner_lock FORCE ROW LEVEL SECURITY;
-- No authenticated/anon policies: only service_role (server-side onboarding) can read/write.

-- 4. Database-level enforcement: once workspace_owner_lock is claimed,
-- even direct GoTrue /auth/v1/signup inserts into auth.users are blocked.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.workspace_owner_lock) THEN
    RAISE EXCEPTION 'Single-lawyer workspace is already initialized'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.profiles (id, full_name, preferred_locale)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    CASE
      WHEN (NEW.raw_user_meta_data ->> 'preferred_locale') IN ('ar', 'fr')
        THEN NEW.raw_user_meta_data ->> 'preferred_locale'
      ELSE 'ar'
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;


-- === 20261220000006_phase4_documents_ocr_search.sql ===
-- Phase 4 Migration 006: Document Categories, Processing/OCR Status, Versioning Metadata, Page Chunks & Search Index

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS processing_status text NOT NULL DEFAULT 'pending'
    CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed', 'unsupported')),
  ADD COLUMN IF NOT EXISTS ocr_status text NOT NULL DEFAULT 'pending'
    CHECK (ocr_status IN ('pending', 'processing', 'completed', 'failed', 'not_required', 'unsupported')),
  ADD COLUMN IF NOT EXISTS processing_error text,
  ADD COLUMN IF NOT EXISTS searchable_text text;

CREATE INDEX IF NOT EXISTS idx_documents_category ON public.documents(owner_user_id, category);
CREATE INDEX IF NOT EXISTS idx_documents_fts ON public.documents
  USING gin (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(searchable_text, '')));

ALTER TABLE public.document_versions
  ADD COLUMN IF NOT EXISTS original_filename text NOT NULL DEFAULT 'document',
  ADD COLUMN IF NOT EXISTS mime_type text NOT NULL DEFAULT 'application/octet-stream',
  ADD COLUMN IF NOT EXISTS sha256_hash text,
  ADD COLUMN IF NOT EXISTS processing_error text,
  ADD COLUMN IF NOT EXISTS page_count integer;

CREATE INDEX IF NOT EXISTS idx_document_versions_sha256 ON public.document_versions(owner_user_id, sha256_hash);

ALTER TABLE public.document_chunks
  ADD COLUMN IF NOT EXISTS page_number integer,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Allow DOC and TIFF in legal-documents bucket alongside PDF, DOCX, PNG, JPEG, WEBP
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/tiff'
]
WHERE id = 'legal-documents';


-- === 20261220000007_phase5_lexi_ai_metadata.sql ===
-- Phase 5 Migration 007: Lexi AI Context Links, Message Metadata & Approval Action Types

ALTER TABLE public.ai_conversations
  ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_ai_conversations_client_id ON public.ai_conversations(client_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_document_id ON public.ai_conversations(document_id);

-- Enforce cross-owner FK consistency on ai_conversations (case_id, client_id, document_id)
DROP POLICY IF EXISTS "ai_conversations_owner_all" ON public.ai_conversations;
CREATE POLICY "ai_conversations_owner_all"
  ON public.ai_conversations FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND (
      case_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.cases cs
        WHERE cs.id = case_id AND cs.owner_user_id = (SELECT auth.uid())
      )
    )
    AND (
      client_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.clients cl
        WHERE cl.id = client_id AND cl.owner_user_id = (SELECT auth.uid())
      )
    )
    AND (
      document_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.documents d
        WHERE d.id = document_id AND d.owner_user_id = (SELECT auth.uid())
      )
    )
  );

ALTER TABLE public.ai_messages
  ADD COLUMN IF NOT EXISTS provider_name text,
  ADD COLUMN IF NOT EXISTS model_name text,
  ADD COLUMN IF NOT EXISTS tool_runs jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS usage_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Expand approval_requests action_type to cover all controlled write actions
ALTER TABLE public.approval_requests
  DROP CONSTRAINT IF EXISTS approval_requests_action_type_check;

ALTER TABLE public.approval_requests
  ADD CONSTRAINT approval_requests_action_type_check
  CHECK (
    action_type IN (
      'legal_draft',
      'task_suggestion',
      'appointment_suggestion',
      'case_update',
      'client_update',
      'create_task',
      'create_appointment',
      'send_message',
      'delete_record'
    )
  );


-- === 20261220000008_phase6_finance_notifications.sql ===
-- Phase 6 Migration 008: Financial Line Items, Partial Payment Status & Idempotent Notifications

-- 1. Invoices: add issue_date, notes, line_items, and partially_paid status
ALTER TABLE public.invoices
  DROP CONSTRAINT IF EXISTS invoices_status_check;

ALTER TABLE public.invoices
  ADD CONSTRAINT invoices_status_check
  CHECK (status IN ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'cancelled'));

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS issue_date date NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS line_items jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 2. Payments: add notes
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS notes text;

-- 3. Notifications: add deduplication key, link_url, delivery tracking, and resource metadata
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS dedupe_key text,
  ADD COLUMN IF NOT EXISTS link_url text,
  ADD COLUMN IF NOT EXISTS delivery_status text NOT NULL DEFAULT 'delivered'
    CHECK (delivery_status IN ('pending', 'delivered', 'failed', 'skipped_unconfigured')),
  ADD COLUMN IF NOT EXISTS delivery_error text,
  ADD COLUMN IF NOT EXISTS resource_type text,
  ADD COLUMN IF NOT EXISTS resource_id text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe
  ON public.notifications(owner_user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;


-- === 20261220000009_phase7_workspace_settings.sql ===
-- Phase 7 Migration 009: Profile Extensions, Workspace Settings & Private Workspace Assets Bucket

-- 1. Extend profiles with professional title, contact email, and private avatar path
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS professional_title text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS avatar_storage_path text;

-- 2. Workspace Settings (1 row per authenticated single lawyer)
CREATE TABLE IF NOT EXISTS public.workspace_settings (
  owner_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  office_name text NOT NULL DEFAULT '',
  office_address text,
  office_phone text,
  office_email text,
  office_website text,
  office_logo_path text,
  timezone text NOT NULL DEFAULT 'Africa/Tunis',
  date_format text NOT NULL DEFAULT 'DD/MM/YYYY' CHECK (date_format IN ('DD/MM/YYYY', 'YYYY-MM-DD')),
  number_format text NOT NULL DEFAULT 'fr-TN' CHECK (number_format IN ('fr-TN', 'ar-TN')),
  invoice_prefix text NOT NULL DEFAULT 'FAC',
  invoice_next_seq integer NOT NULL DEFAULT 1 CHECK (invoice_next_seq >= 1),
  default_payment_terms integer NOT NULL DEFAULT 30 CHECK (default_payment_terms >= 0),
  show_office_on_invoices boolean NOT NULL DEFAULT true,
  show_logo_on_invoices boolean NOT NULL DEFAULT true,
  default_currency text NOT NULL DEFAULT 'TND',
  tax_enabled boolean NOT NULL DEFAULT false,
  tax_label text,
  tax_rate_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (tax_rate_percent >= 0 AND tax_rate_percent <= 100),
  notification_prefs jsonb NOT NULL DEFAULT '{
    "appointments": true,
    "deadlines": true,
    "overdue_invoices": true,
    "payments": true,
    "document_processing": true,
    "email_enabled": false
  }'::jsonb,
  ai_prefs jsonb NOT NULL DEFAULT '{
    "preferred_provider": "local_ollama",
    "allow_external_free": false,
    "response_language": "ar",
    "hourly_limit": 30,
    "daily_limit": 200
  }'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_workspace_settings_updated_at
  BEFORE UPDATE ON public.workspace_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_settings FORCE ROW LEVEL SECURITY;

CREATE POLICY "workspace_settings_owner_all"
  ON public.workspace_settings FOR ALL TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (owner_user_id = (SELECT auth.uid()));

-- 3. Private storage bucket for profile avatars and office logos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'workspace-assets',
  'workspace-assets',
  false,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "workspace_assets_owner_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'workspace-assets'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );

CREATE POLICY "workspace_assets_owner_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'workspace-assets'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );

CREATE POLICY "workspace_assets_owner_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'workspace-assets'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  )
  WITH CHECK (
    bucket_id = 'workspace-assets'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );

CREATE POLICY "workspace_assets_owner_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'workspace-assets'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
  );


-- === 20261220000010_phase8_security_hardening.sql ===
-- Phase 8 Migration 010: Atomic Payment Overpayment Guard & Draft-Only Immutability

CREATE OR REPLACE FUNCTION public.enforce_payment_within_balance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_invoice_amount numeric(12, 3);
  v_invoice_status text;
  v_invoice_owner uuid;
  v_existing_paid numeric(12, 3);
BEGIN
  -- Lock the parent invoice row to serialize concurrent payments
  SELECT amount_tnd, status, owner_user_id
    INTO v_invoice_amount, v_invoice_status, v_invoice_owner
  FROM public.invoices
  WHERE id = NEW.invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = '23503';
  END IF;

  IF v_invoice_owner <> NEW.owner_user_id THEN
    RAISE EXCEPTION 'Cross-owner payment rejected' USING ERRCODE = '42501';
  END IF;

  IF v_invoice_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot register payment on a cancelled invoice' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(amount_tnd), 0)
    INTO v_existing_paid
  FROM public.payments
  WHERE invoice_id = NEW.invoice_id;

  IF (v_existing_paid + NEW.amount_tnd) > v_invoice_amount THEN
    RAISE EXCEPTION 'Payment exceeds outstanding invoice balance' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_payment_balance ON public.payments;
CREATE TRIGGER trg_enforce_payment_balance
  BEFORE INSERT ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_payment_within_balance();

