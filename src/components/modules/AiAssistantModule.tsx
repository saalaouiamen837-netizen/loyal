"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { getPhase5Labels } from "@/i18n/phase5-labels";
import type { AiProviderDescriptor } from "@/server/ai/providers";
import type {
  AiConversationRow,
  AiMessageRow,
  ApprovalRequestRow,
} from "@/server/ai/queries";
import type { ClientRow } from "@/server/clients/queries";
import type { CaseRow } from "@/server/cases/queries";
import type { DocumentRow } from "@/server/documents/queries";
import {
  createApprovalRequestAction,
  deleteConversationAction,
  resolveApprovalRequestAction,
} from "@/server/ai/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialActionState: ActionResult = { status: "idle" };

export function AiAssistantWorkspace({
  locale,
  providers,
  conversations,
  activeConversationId,
  initialMessages,
  approvals,
  clients,
  cases,
  documents,
  initialClientId,
  initialCaseId,
  initialDocumentId,
}: {
  locale: Locale;
  providers: AiProviderDescriptor[];
  conversations: AiConversationRow[];
  activeConversationId: string | null;
  initialMessages: AiMessageRow[];
  approvals: ApprovalRequestRow[];
  clients: ClientRow[];
  cases: CaseRow[];
  documents: DocumentRow[];
  initialClientId?: string;
  initialCaseId?: string;
  initialDocumentId?: string;
}) {
  const t = getPhase5Labels(locale);
  const router = useRouter();
  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);
  const configuredProviders = providers.filter((p) => p.configured);
  const hasAnyProvider = configuredProviders.length > 0;

  const [conversationId, setConversationId] = useState<string | null>(
    activeConversationId
  );
  const [messages, setMessages] = useState<AiMessageRow[]>(initialMessages);
  const [mode, setMode] = useState<"chat" | "document_analysis">("chat");
  const [clientId, setClientId] = useState(initialClientId ?? "");
  const [caseId, setCaseId] = useState(initialCaseId ?? "");
  const [documentId, setDocumentId] = useState(initialDocumentId ?? "");
  const [allowExternal, setAllowExternal] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [approvalState, approvalAction, approvalPending] = useActionState(
    createApprovalRequestAction,
    initialActionState
  );

  async function sendPrompt(textToSend: string) {
    if (!textToSend.trim() || loading) return;
    setLoading(true);
    setErrorMsg(null);

    const optimisticUserMsg: AiMessageRow = {
      id: `local-${Date.now()}`,
      conversation_id: conversationId ?? "pending",
      role: "user",
      content: textToSend.trim(),
      citations: [],
      provider_name: null,
      model_name: null,
      tool_runs: [],
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          conversationId,
          prompt: textToSend.trim(),
          mode,
          clientId: clientId || null,
          caseId: caseId || null,
          documentId: documentId || null,
          allowExternalFreeProvider: allowExternal,
        }),
      });

      const data = (await res.json()) as {
        conversationId?: string;
        content?: string;
        citations?: AiMessageRow["citations"];
        toolRuns?: AiMessageRow["tool_runs"];
        provider?: string;
        model?: string;
        error?: string;
      };

      if (data.conversationId && !conversationId) {
        setConversationId(data.conversationId);
      }

      if (!res.ok || data.error) {
        setErrorMsg(data.error || "AI request failed.");
        return;
      }

      setPrompt("");
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          conversation_id: data.conversationId ?? conversationId ?? "active",
          role: "assistant",
          content: data.content ?? "",
          citations: data.citations ?? [],
          provider_name: data.provider ?? null,
          model_name: data.model ?? null,
          tool_runs: data.toolRuns ?? [],
          created_at: new Date().toISOString(),
        },
      ]);
    } catch {
      setErrorMsg("Network error while contacting AI endpoint.");
    } finally {
      setLoading(false);
    }
  }

  function handleNewConversation() {
    setConversationId(null);
    setMessages([]);
    setPrompt("");
    setErrorMsg(null);
    setMode("chat");
    setClientId("");
    setCaseId("");
    setDocumentId("");
    router.push(`/${locale}/ai-assistant`);
    promptInputRef.current?.focus();
  }

  function handleRegenerate() {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (lastUser) {
      void sendPrompt(lastUser.content);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
      {/* Left Sidebar: Conversations & Providers */}
      <div className="space-y-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t.conversations}</CardTitle>
            <button
              type="button"
              onClick={handleNewConversation}
              className="rounded-md bg-navy-50 px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-navy-100 transition-colors cursor-pointer"
            >
              + {t.newChat}
            </button>
          </CardHeader>
          <CardContent className="space-y-2 max-h-72 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="text-xs text-foreground-muted">{t.noConversations}</p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    conv.id === conversationId
                      ? "border-navy-700 bg-navy-50 font-semibold text-navy-900"
                      : "border-border hover:bg-surface-muted"
                  }`}
                >
                  <Link
                    href={`/${locale}/ai-assistant?c=${conv.id}`}
                    className="truncate flex-1"
                  >
                    {conv.title}
                  </Link>
                  <form action={deleteConversationAction}>
                    <input type="hidden" name="id" value={conv.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <button
                      type="submit"
                      aria-label={t.deleteChat}
                      className="text-foreground-muted hover:text-red-700 cursor-pointer"
                    >
                      ✕
                    </button>
                  </form>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.providerStatusTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {providers.map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-border p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-navy-900">{p.id}</span>
                  <Badge variant={p.configured ? "navy" : "neutral"}>
                    {p.configured ? "Ready" : "Not set"}
                  </Badge>
                </div>
                <p className="text-foreground-muted">{p.costLabel}</p>
                <p className="text-[11px] text-slate-400">{p.limitsNote}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Main Chat & Document Analysis Workspace */}
      <div className="xl:col-span-2 space-y-4">
        {!hasAnyProvider && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            {t.noProviderConfigured}
          </div>
        )}

        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={mode === "chat" ? "primary" : "secondary"}
                onClick={() => setMode("chat")}
              >
                {t.modeChat}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mode === "document_analysis" ? "primary" : "secondary"}
                onClick={() => {
                  setMode("document_analysis");
                  if (!prompt.trim()) setPrompt(t.analyzePromptDefault);
                }}
              >
                {t.modeAnalysis}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                aria-label={t.selectClient}
                className="h-9 px-2.5 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="">{t.selectClient}</option>
                {clients.map((cl) => (
                  <option key={cl.id} value={cl.id}>
                    {cl.full_name}
                  </option>
                ))}
              </select>

              <select
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                aria-label={t.selectCase}
                className="h-9 px-2.5 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="">{t.selectCase}</option>
                {cases.map((cs) => (
                  <option key={cs.id} value={cs.id}>
                    {cs.reference}
                  </option>
                ))}
              </select>

              <select
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                aria-label={t.selectDocument}
                className="h-9 px-2.5 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="">{t.selectDocument}</option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-2 text-xs text-foreground-muted cursor-pointer">
              <input
                type="checkbox"
                checked={allowExternal}
                onChange={(e) => setAllowExternal(e.target.checked)}
                className="mt-0.5"
              />
              <span>{t.externalConsentLabel}</span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 min-h-[340px] max-h-[520px] overflow-y-auto">
            {messages.length === 0 ? (
              <div className="py-16 text-center text-xs text-foreground-muted">
                {t.disclaimer}
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl p-4 space-y-2 text-sm ${
                    msg.role === "user"
                      ? "bg-navy-900 text-white ms-8"
                      : "bg-surface-muted border border-border me-8"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] opacity-80">
                    <span>{msg.role === "user" ? "Avocat" : "Lexi AI"}</span>
                    {msg.role === "assistant" && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(msg.content);
                            setCopiedId(msg.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="hover:underline cursor-pointer"
                        >
                          {copiedId === msg.id ? t.copied : t.copy}
                        </button>
                        <button
                          type="button"
                          onClick={handleRegenerate}
                          className="hover:underline cursor-pointer"
                        >
                          {t.regenerate}
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="pt-2 border-t border-border/60 space-y-1">
                      <p className="text-[11px] font-semibold text-navy-900">
                        {t.citationsTitle}
                      </p>
                      {msg.citations.map((c, i) => (
                        <Link
                          key={`${c.documentId}-${i}`}
                          href={`/${locale}/documents/${c.documentId}`}
                          className="block text-[11px] text-navy-800 hover:underline"
                        >
                          • {c.title}
                          {c.pageNumber ? ` (p. ${c.pageNumber})` : ""}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(prompt);
          }}
          className="space-y-3"
        >
          <textarea
            ref={promptInputRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder={t.promptPlaceholder}
            className="w-full p-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-foreground-muted">{t.disclaimer}</span>
            <Button type="submit" disabled={loading || !prompt.trim()}>
              {loading ? t.sending : t.send}
            </Button>
          </div>
        </form>
      </div>

      {/* Right Column: Human-in-the-Loop Approval Requests */}
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t.proposeActionTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={approvalAction} className="space-y-3">
              <ActionFeedback state={approvalState} />
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="conversationId" value={conversationId ?? ""} />
              <input type="hidden" name="caseId" value={caseId} />

              <select
                name="actionType"
                defaultValue="task_suggestion"
                className="w-full h-9 px-2.5 rounded-lg border border-border bg-surface text-xs"
              >
                {Object.entries(t.actionTypes).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              <Input id="propTitle" name="title" required minLength={2} label={t.actionTitle} />
              <textarea
                name="details"
                rows={2}
                placeholder={t.actionDetails}
                className="w-full p-2.5 rounded-lg border border-border bg-surface text-xs"
              />
              <Button type="submit" size="sm" className="w-full" disabled={approvalPending}>
                {t.proposeBtn}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.approvalsTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 max-h-96 overflow-y-auto">
            {approvals.length === 0 ? (
              <p className="text-xs text-foreground-muted">{t.noApprovals}</p>
            ) : (
              approvals.map((app) => {
                const payload = (app.payload ?? {}) as { title?: string; details?: string };
                return (
                  <div
                    key={app.id}
                    className="rounded-lg border border-border p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-navy-900">
                        {payload.title || app.action_type}
                      </span>
                      <Badge variant={app.status === "pending" ? "navy" : "outline"}>
                        {app.status}
                      </Badge>
                    </div>
                    {payload.details && (
                      <p className="text-foreground-muted">{payload.details}</p>
                    )}
                    {app.status === "pending" && (
                      <div className="flex items-center gap-2 pt-1">
                        <form action={resolveApprovalRequestAction}>
                          <input type="hidden" name="id" value={app.id} />
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="decision" value="approved" />
                          <Button type="submit" size="sm">
                            {t.approve}
                          </Button>
                        </form>
                        <form action={resolveApprovalRequestAction}>
                          <input type="hidden" name="id" value={app.id} />
                          <input type="hidden" name="locale" value={locale} />
                          <input type="hidden" name="decision" value="rejected" />
                          <Button type="submit" size="sm" variant="ghost">
                            {t.reject}
                          </Button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
