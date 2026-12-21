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
