import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase5Labels } from "@/i18n/phase5-labels";
import { listAvailableProviders } from "@/server/ai/providers";
import {
  getConversationMessages,
  listAiConversations,
  listPendingApprovals,
} from "@/server/ai/queries";
import { listClients } from "@/server/clients/queries";
import { listCases } from "@/server/cases/queries";
import { listDocuments } from "@/server/documents/queries";
import { AppShell } from "@/components/layout/AppShell";
import { AiAssistantWorkspace } from "@/components/modules/AiAssistantModule";

export default async function AiAssistantPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    c?: string;
    clientId?: string;
    caseId?: string;
    documentId?: string;
  }>;
}) {
  const locale = await resolveLocale(params);
  const sp = await searchParams;
  const dict = getDictionary(locale);
  const t = getPhase5Labels(locale);

  const providers = listAvailableProviders();
  const [conversations, approvals, clients, cases, documents] = await Promise.all([
    listAiConversations(),
    listPendingApprovals(),
    listClients({ status: "active" }),
    listCases(),
    listDocuments(),
  ]);

  const activeConvId = sp.c ?? null;
  const initialMessages = activeConvId
    ? await getConversationMessages(activeConvId)
    : [];

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="aiAssistant">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">{t.title}</h1>
          <p className="text-sm text-foreground-muted mt-1">{t.subtitle}</p>
        </div>

        <AiAssistantWorkspace
          key={activeConvId ?? "new"}
          locale={locale}
          providers={providers}
          conversations={conversations}
          activeConversationId={activeConvId}
          initialMessages={initialMessages}
          approvals={approvals}
          clients={clients}
          cases={cases}
          documents={documents}
          initialClientId={sp.clientId}
          initialCaseId={sp.caseId}
          initialDocumentId={sp.documentId}
        />
      </div>
    </AppShell>
  );
}
