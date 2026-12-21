# LexOffice AI — AI Policy & Zero-Paid-Cost Architecture

## 1. Mandatory Zero-Paid-Cost Rule
- LexOffice AI **must never** call any paid AI API (no paid OpenAI, Anthropic, Gemini, or other paid endpoints).
- The system **must never** silently fall back to a paid provider.
- If free-tier or local model capacity is unavailable or rate-limited, the UI must display a clear localized message in Arabic or French and **preserve the user's draft/input**.

## 2. Legal AI Guardrails
- **Owner Boundary:** AI context builders only read records owned by the authenticated lawyer.
- **No Fabrication:** The assistant must never invent Tunisian legislation, article numbers, court rulings, or URLs. When uncertain, it must explicitly state uncertainty.
- **Human-in-the-Loop:** Sensitive AI actions (drafting legal documents, creating tasks/appointments) are stored in `approval_requests` and require explicit lawyer approval before execution.
- **Usage Tracking:** `usage_records` tracks free/local AI usage without paid billing assumptions.
