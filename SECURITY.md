# LexOffice AI — Security Architecture & Controls

## 1. Core Security Guarantees
1. **Strict Single-Owner Isolation:** Every private table enforces PostgreSQL RLS using `(SELECT auth.uid()) = owner_user_id`. Even if another user obtains a record UUID, they cannot read or modify it.
2. **Restricted Registration:** Public multi-user self-registration is blocked once the initial lawyer account is created.
3. **Never Trust Client Claims:** Client-supplied `owner_user_id` or `user_id` values are ignored; server actions derive identity exclusively from `supabase.auth.getUser()`.
4. **Private Storage & Signed URLs:** Legal documents live in a private Supabase Storage bucket (`legal-documents`) under `<owner_user_id>/...` paths; downloads require authenticated server-side authorization and short-lived signed URLs.
5. **Secret Hygiene:** `SUPABASE_SERVICE_ROLE_KEY` is strictly server-only (`src/lib/supabase/admin.ts`) and never imported in client components.

## 2. Application Controls
- **Input Validation:** Zod schemas validate all Server Action and API payloads.
- **Audit Logging:** Authentication events, document operations, AI approvals, and financial mutations are logged to `audit_logs`.
- **Compliance Disclaimer:** No security or legal compliance claim is made without executed tests against a live PostgreSQL instance.
