# LexOffice AI

Multi-tenant legal practice management SaaS platform for lawyers in Tunisia, with an integrated zero-paid-cost legal AI assistant and full Arabic (RTL) / French (LTR) localization.

## Technology Stack

- **Framework:** Next.js (App Router) + TypeScript (strict mode)
- **Styling:** Tailwind CSS (Minimal Modern SaaS design system)
- **Database, Auth & Storage:** Supabase (PostgreSQL, Row Level Security, Auth, Private Storage)
- **Hosting & CI/CD:** GitHub + Vercel

## Project Documentation

- [`AGENTS.md`](./AGENTS.md) — Permanent engineering rules
- [`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md) — Product requirements, modules, and localization
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Application architecture and folder structure
- [`DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md) — Multi-tenant PostgreSQL schema and RLS design
- [`SECURITY.md`](./SECURITY.md) — Security controls, isolation, and auditability
- [`AI_POLICY.md`](./AI_POLICY.md) — Zero-paid-cost AI provider abstraction and legal guardrails
- [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) — Phased implementation roadmap (Phases 0–10)
- [`PROJECT_STATUS.md`](./PROJECT_STATUS.md) — Current phase, completed work, and open decisions
- [`TESTING.md`](./TESTING.md) — Testing strategy and verification gates
- [`DEPLOYMENT.md`](./DEPLOYMENT.md) — Environment setup and Vercel/Supabase deployment guide
- [`.env.example`](./.env.example) — Required environment variables template (no secrets)

## Current Status

**Phase 0 (Inspect and Plan):** Documentation and architecture baseline created. Awaiting product owner approval before initializing the Next.js application in Phase 1.
