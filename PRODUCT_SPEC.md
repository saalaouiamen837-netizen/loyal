# LexOffice AI — Product Specification

## 1. Product Identity
- **Name:** LexOffice AI
- **Target Market:** Tunisia (one individual lawyer / private legal practice)
- **Type:** Private Single-Lawyer Legal Workspace & AI Assistant
- **Design Style:** Minimal Modern SaaS — white and light-gray surfaces, restrained navy-blue accents, clean tables/forms, responsive desktop & mobile layouts.

## 2. Localization & Directionality
- **Languages:** Arabic (`ar`, RTL — default) and French (`fr`, LTR).
- **Scope:** All UI labels, navigation menus, forms, validation errors, emails, and notifications must be translatable.

## 3. Core Surfaces & Modules
1. **Public Overview & Single-Lawyer Auth:** Landing page, secure initial lawyer account setup, email/password login, email verification, password recovery, and session persistence. Public multi-user self-registration is restricted after initial setup.
2. **Lawyer Dashboard:** Key metrics, upcoming hearings, pending tasks, financial summary, recent activity.
3. **Client Management:** Individual and company clients, contact details, private notes, linked documents, related cases.
4. **Case Management:** Case references, court case numbers, legal categories, courts, status, dates, hearings, procedural events (`case_events`), notes.
5. **Legal Document Management:** Private uploads (PDF, DOCX, images), Arabic/French text extraction & OCR, `document_versions`, `document_chunks` for AI search.
6. **Work Management:** Personal tasks, deadlines, appointments, reminders.
7. **Financial Management:** Client invoices, payments, financial summaries in TND.
8. **Legal AI Assistant:** Private legal conversations, legal document analysis, legal research, drafting legal documents (kept as drafts until approved), client/case retrieval, task/appointment suggestions, `approval_requests`, `ai_tool_runs`, and `usage_records` (zero paid AI cost).
9. **LexiCompanion Mascot:** Consistent 3D cartoon lawyer companion (`LexiCompanion`) offering non-intrusive contextual help in Arabic and French across desktop and mobile.
10. **Notifications & Analytics:** Personal notifications and practice analytics.
