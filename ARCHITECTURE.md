# LexOffice AI — Application Architecture

## 1. Architectural Principles
- **Single-Lawyer Model:** Built for one authenticated lawyer. No organizations, memberships, invitations, or multi-user team roles.
- **Framework:** Next.js App Router with TypeScript `strict: true`.
- **Separation of Concerns:** UI components remain purely presentational; business logic lives in `src/server/` services and Server Actions / API Routes.
- **Ownership Isolation:** Every private table enforces `owner_user_id = (SELECT auth.uid())` via PostgreSQL Row Level Security (RLS).

## 2. Folder Structure

```text
LexOffice-AI/
├── .env.example
├── package.json
├── tsconfig.json
├── next.config.ts
├── supabase/
│   ├── config.toml              # Local Supabase configuration
│   ├── migrations/              # Versioned SQL migrations & RLS policies
│   ├── tests/                   # pgTAP RLS ownership tests
│   └── seed.sql                 # Synthetic seed data only
├── public/
│   └── assets/
│       └── lexi/                # Single consistent LexiCompanion character asset
├── src/
│   ├── app/
│   │   ├── [locale]/            # 'ar' (RTL) and 'fr' (LTR)
│   │   │   ├── (marketing)/     # Public overview
│   │   │   ├── (auth)/          # Login, initial lawyer setup, forgot/reset password
│   │   │   ├── (app)/           # Protected single-lawyer workspace
│   │   │   │   ├── dashboard/
│   │   │   │   ├── clients/
│   │   │   │   ├── cases/
│   │   │   │   ├── documents/
│   │   │   │   ├── calendar/
│   │   │   │   ├── finance/
│   │   │   │   ├── ai-assistant/
│   │   │   │   ├── analytics/
│   │   │   │   └── settings/
│   │   │   └── auth/callback/   # Email verification & PKCE callback
│   ├── components/
│   │   ├── ui/                  # Design system primitives
│   │   ├── layout/              # AppShell, AuthLayoutShell, LanguageSwitcher
│   │   ├── lexi/                # LexiCompanion reusable component
│   │   ├── auth/                # Auth forms
│   │   └── modules/             # Feature components
│   ├── i18n/                    # Arabic & French dictionaries
│   ├── lib/supabase/            # Browser, server, and server-only admin clients
│   └── server/auth/             # Server Actions, Zod schemas, single-lawyer setup guard
└── tests/                       # Automated verification tests
```
