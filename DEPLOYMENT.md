# LexOffice AI — Staging & Deployment Guide

## 1. Environments
- **Development:** Local Next.js (`localhost:3000`) + Supabase Dev project (or local Docker Supabase) + synthetic data only.
- **Staging:** Vercel Preview (`staging` branch) + dedicated Supabase Staging project + `scripts/verify-staging.mjs`.
- **Production:** Vercel Production (`main` branch) + dedicated Supabase Production project (requires explicit owner approval).

## 2. Step-by-Step Supabase Staging Setup
1. Create an isolated **Supabase Staging** project in the Supabase Dashboard (do **not** use Production).
2. Apply all 10 SQL migrations in `supabase/migrations/` in exact numeric order (`001` through `010`) via Supabase SQL Editor or `npx.cmd supabase db push`.
3. Copy `.env.example` to `.env.local` (never commit `.env.local` to Git) and fill:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never `NEXT_PUBLIC_`)
   - `NEXT_PUBLIC_APP_URL=http://localhost:3000` (or your Vercel Staging URL in Vercel Preview env vars)
4. Run the live Staging verification suite (synthetic users only):
   ```powershell
   $env:NODE_OPTIONS="--use-system-ca"
   node --env-file=.env.local scripts/verify-staging.mjs
   ```

## 3. Vercel Staging Setup
1. Install Git for Windows and initialize the repository (`git init`), pushing to a private GitHub repo (`staging` branch).
2. Connect the GitHub repository to Vercel.
3. Configure Staging/Preview environment variables in Vercel (`Preview` scope only, never `Production` yet).
4. Note on OCR: Heavy multi-page Scanned PDF OCR (`tesseract.js` + `@napi-rs/canvas`) should be offloaded to a dedicated background worker in production to avoid Serverless timeout/memory limits.
