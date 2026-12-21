-- pgTAP RLS & Single-Lawyer Ownership Verification Suite
-- Run locally with: supabase test db (requires Docker + supabase start)

BEGIN;
SELECT plan(5);

-- 1. Verify RLS is enabled and forced on core tables
SELECT ok(
  (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE relname = 'clients'),
  'RLS is enabled and forced on public.clients'
);

SELECT ok(
  (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE relname = 'cases'),
  'RLS is enabled and forced on public.cases'
);

SELECT ok(
  (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE relname = 'documents'),
  'RLS is enabled and forced on public.documents'
);

SELECT ok(
  (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE relname = 'approval_requests'),
  'RLS is enabled and forced on public.approval_requests'
);

SELECT ok(
  (SELECT NOT public FROM storage.buckets WHERE id = 'legal-documents'),
  'Storage bucket legal-documents is private'
);

SELECT * FROM finish();
ROLLBACK;
