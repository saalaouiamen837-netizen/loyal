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
