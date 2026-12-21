# LEXOFFICE AI — PERMANENT ENGINEERING RULES

1. Always read `PRODUCT_SPEC.md` and `PROJECT_STATUS.md` before making changes.
2. Follow the approved single-lawyer architecture in `ARCHITECTURE.md`.
3. Never silently change product requirements.
4. Explain technical decisions in Arabic.
5. Keep code, identifiers, and technical documentation in English.
6. Use TypeScript strict mode.
7. Use reusable components and modular architecture.
8. Keep business logic out of presentation components.
9. Validate all inputs on the server.
10. Apply authentication and ownership checks to every protected operation.
11. Enforce single-lawyer data ownership with PostgreSQL RLS (`owner_user_id = auth.uid()`).
12. Never trust client-side user IDs or role claims.
13. Never expose service-role keys or secrets.
14. Never use paid AI APIs.
15. Never send confidential legal documents to an external provider without approved safeguards.
16. Never fabricate Tunisian legislation or legal sources.
17. Require explicit lawyer approval for sensitive AI actions.
18. Use synthetic data in development and testing.
19. Never commit real secrets.
20. Never delete or overwrite existing project work without approval.
21. Run tests after every meaningful change.
22. Never claim tests passed unless they were actually executed.
23. Update `PROJECT_STATUS.md` after each phase.
24. Do not leave nonfunctional buttons or fake production workflows.
25. Keep Arabic RTL and French LTR fully functional.
26. Keep `LexiCompanion` visually consistent across the product.
27. Do not deploy to Production with unresolved critical security issues.
28. Ask the owner one question at a time when a decision is required.

Always prioritize correctness, privacy, security, and maintainability over implementation speed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
