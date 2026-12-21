# LexOffice AI — Phased Implementation Plan

| Phase | Scope | Exit Gate |
| :--- | :--- | :--- |
| **Phase 0** | Inspect workspace, assess tools, create architecture, DB, security, AI, and roadmap docs | Owner approves plan |
| **Phase 1** | Initialize Next.js App Router + TypeScript strict + Tailwind + Minimal SaaS design system + AR (RTL) / FR (LTR) i18n + responsive shell + `LexiCompanion` | App runs, switches AR/FR cleanly, tests pass |
| **Phase 2** | Single-lawyer local Supabase foundation, 19-table schema, `owner_user_id` RLS, private storage bucket, real Supabase Auth & single-lawyer registration guard | Migration/RLS checks, auth & build tests pass |
| **Phase 3** | Clients, Cases, Case Events, Tasks, Appointments, Notes connected to real PostgreSQL | Real DB persistence & ownership tests pass |
| **Phase 4** | Private Document Storage, signed URLs, versioning, PDF/DOCX extraction, AR/FR OCR, `document_chunks` | Unauthorized file access tests pass |
| **Phase 5** | Modular zero-paid-cost AI assistant, document analysis, legal research, drafting, `ai_tool_runs`, `approval_requests`, `LexiCompanion` AI integration | Privacy, quota-exhaustion & approval tests pass |
| **Phase 6** | Finance (`invoices`, `payments`) & personal `notifications` | Financial calculation & notification tests pass |
| **Phase 7** | Analytics & settings | Aggregation & ownership tests pass |
| **Phase 8** | End-to-end security, RLS, and functional testing | All test suites pass; zero critical security gaps |
| **Phase 9** | GitHub, Vercel, and Supabase Staging & Production deployment | Staging verified before Production |
| **Phase 10** | Closed pilot & launch | Pilot feedback & monitoring verified |
