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
