import type { Locale } from "./config";

export function getPhase5Labels(locale: Locale) {
  if (locale === "fr") {
    return {
      title: "Assistant Juridique Lexi AI",
      subtitle:
        "Analyse de documents, recherche RAG sur vos dossiers, rédaction assistée et actions soumises à approbation (0 € d'API payante).",
      newChat: "Nouvelle conversation",
      conversations: "Historique",
      noConversations: "Aucune conversation enregistrée.",
      modeChat: "Discussion juridique",
      modeAnalysis: "Analyse structurée de document",
      selectClient: "Client (optionnel)",
      selectCase: "Affaire (optionnelle)",
      selectDocument: "Document (optionnel)",
      providerStatusTitle: "Fournisseurs IA gratuits / locaux",
      noProviderConfigured:
        "Aucun fournisseur IA local ou gratuit n'est configuré (.env.local). Configurez Ollama local (OLLAMA_BASE_URL) ou un niveau gratuit explicite pour activer les réponses.",
      externalConsentLabel:
        "J'autorise l'envoi d'extraits sélectionnés vers un fournisseur gratuit externe (sinon, seul Ollama local est utilisé).",
      promptPlaceholder:
        "Posez votre question juridique ou demandez l'analyse d'un document...",
      analyzePromptDefault:
        "Effectue une analyse juridique structurée complète du document sélectionné avec références de pages.",
      send: "Envoyer",
      sending: "Analyse en cours...",
      copy: "Copier",
      copied: "Copié",
      regenerate: "Régénérer",
      citationsTitle: "Sources citées (documents privés)",
      approvalsTitle: "Actions en attente d'approbation",
      noApprovals: "Aucune action en attente.",
      proposeActionTitle: "Proposer une action / un projet",
      actionType: "Type d'action",
      actionTitle: "Titre",
      actionDetails: "Détails / Contenu du projet",
      proposeBtn: "Enregistrer pour approbation",
      approve: "Approuver et exécuter",
      reject: "Rejeter",
      deleteChat: "Supprimer",
      actionTypes: {
        legal_draft: "Projet juridique (Draft)",
        task_suggestion: "Suggestion de tâche",
        appointment_suggestion: "Suggestion de rendez-vous",
      },
      disclaimer:
        "Lexi n'invente jamais de lois tunisiennes. Les projets générés restent des brouillons jusqu'à validation par l'avocat.",
    };
  }

  return {
    title: "المساعد القانوني Lexi AI",
    subtitle:
      "تحليل الوثائق، البحث المعزز (RAG) في ملفاتك الخاصة، صياغة المسودات، واقتراح الإجراءات بموافقتك الصريحة (بتكلفة مدفوعة 0).",
    newChat: "محادثة جديدة",
    conversations: "سجل المحادثات",
    noConversations: "لا توجد محادثات محفوظة بعد.",
    modeChat: "استشارة ومحادثة قانونية",
    modeAnalysis: "تحليل هيكلي لوثيقة",
    selectClient: "الموكل (اختياري)",
    selectCase: "القضية (اختياري)",
    selectDocument: "الوثيقة (اختياري)",
    providerStatusTitle: "مزوّدو الذكاء الاصطناعي المجانيون / المحليون",
    noProviderConfigured:
      "لم يتم ضبط أي مزوّد ذكاء اصطناعي محلي أو مجاني في (.env.local). أضف OLLAMA_BASE_URL محلياً أو مفتاح باقة مجانية لتفعيل الردود دون أي تلفيق.",
    externalConsentLabel:
      "أوافق صراحةً على إرسال المقتطفات المختارة إلى مزوّد مجاني خارجي (وإلا يُستخدم Ollama المحلي فقط).",
    promptPlaceholder:
      "اكتب سؤالك القانوني أو اطلب تحليل وثيقة أو صياغة مسودة...",
    analyzePromptDefault:
      "قدّم تحليلاً قانونياً هيكلياً كاملاً للوثيقة المحددة مع ذكر أرقام الصفحات والمعلومات الناقصة.",
    send: "إرسال",
    sending: "جارٍ التحليل...",
    copy: "نسخ",
    copied: "تم النسخ",
    regenerate: "إعادة التوليد",
    citationsTitle: "المصادر المستشهد بها (وثائقك الخاصة)",
    approvalsTitle: "إجراءات بانتظار موافقة المحامي",
    noApprovals: "لا توجد طلبات موافقة معلقة.",
    proposeActionTitle: "اقتراح إجراء أو مسودة للموافقة",
    actionType: "نوع الإجراء",
    actionTitle: "العنوان",
    actionDetails: "التفاصيل / نص المسودة",
    proposeBtn: "حفظ بانتظار الموافقة",
    approve: "موافقة وتنفيذ",
    reject: "رفض",
    deleteChat: "حذف",
    actionTypes: {
      legal_draft: "مسودة قانونية (Draft)",
      task_suggestion: "اقتراح مهمة",
      appointment_suggestion: "اقتراح موعد",
    },
    disclaimer:
      "لا يختلق Lexi أي نصوص قانونية تونسية، وتبقى جميع المخرجات مسودات حتى يراجعها المحامي.",
  };
}
