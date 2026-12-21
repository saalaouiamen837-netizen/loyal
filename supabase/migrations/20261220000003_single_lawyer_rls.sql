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
