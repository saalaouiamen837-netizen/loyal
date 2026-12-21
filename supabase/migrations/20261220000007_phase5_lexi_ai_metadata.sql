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
