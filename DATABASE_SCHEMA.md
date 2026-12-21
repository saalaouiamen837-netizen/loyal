# LexOffice AI — Single-Lawyer Database Schema & RLS Design

## 1. Ownership Model
- Every private table includes `owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` (or `id` / `user_id` for `profiles`).
- PostgreSQL Row Level Security (RLS) is **enabled and forced** on every table.
- Policies restrict every `SELECT`, `INSERT`, `UPDATE`, and `DELETE` to `TO authenticated` where `owner_user_id = (SELECT auth.uid())`.

## 2. Core Tables (19 Tables)
1. `profiles` — One lawyer profile linked to `auth.users(id)`.
2. `clients` — Client information and contact details.
3. `cases` — Legal cases belonging to the lawyer, linked to `clients` where appropriate (status, type, court, reference, dates, notes).
4. `case_events` — Hearings, procedural events, and case history.
5. `documents` — Private legal documents linked to clients or cases.
6. `document_versions` — Document version history and storage paths.
7. `document_chunks` — Extracted text and optional embeddings/metadata for future AI search.
8. `tasks` — Personal legal tasks and deadlines.
9. `appointments` — Hearings, meetings, and appointments.
10. `notes` — Private notes related to clients and cases.
11. `notifications` — Personal notifications.
12. `invoices` — Client invoices.
13. `payments` — Payment records linked to `invoices`.
14. `ai_conversations` — Private AI assistant conversations.
15. `ai_messages` — User and AI messages.
16. `ai_tool_runs` — AI tool execution records.
17. `approval_requests` — Actions requiring explicit lawyer approval.
18. `audit_logs` — Important application activity.
19. `usage_records` — Optional AI usage tracking without paid billing assumptions.
