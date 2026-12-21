# LexOffice AI — Testing Strategy

## 1. Testing Principles
- No feature is marked complete without real tests executed after the final edit.
- Use synthetic data only (never real client or case records).
- Never claim tests pass unless they were actually run and observed passing.

## 2. Test Layers
1. **Unit Tests:** Validation schemas (Zod), permission helpers, financial calculations, AI provider fallback/error handling, i18n completeness.
2. **Database & RLS Isolation Tests:**
   - User A in Org 1 cannot read/write Org 2 clients, cases, documents, or invoices.
   - Lawyer without org-wide permission cannot access unassigned cases.
   - Unauthenticated requests are rejected.
3. **Storage Authorization Tests:**
   - Direct unauthenticated bucket access fails.
   - Cross-tenant signed URL generation fails.
4. **End-to-End / UI Tests:**
   - Arabic RTL & French LTR layout verification.
   - Auth, onboarding, client/case creation, document upload, AI draft approval.
