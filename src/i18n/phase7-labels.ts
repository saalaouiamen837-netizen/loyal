import type { Locale } from "./config";

export function getPhase7Labels(locale: Locale) {
  if (locale === "fr") {
    return {
      analyticsTitle: "Analyses du cabinet",
      analyticsSubtitle:
        "Vue globale de l'activité, performances financières et charge de travail issues de la base de données.",
      practiceOverview: "Vue d'ensemble du cabinet",
      financialAnalytics: "Analyses financières (Facturé vs Encaissé)",
      workloadAnalytics: "Charge de travail & dossiers",
      activityTitle: "Journal d'activité & Audit",
      activitySubtitle:
        "Historique immuable des actions importantes sans exposition de secrets ni de contenus confidentiels.",
      settingsTitle: "Paramètres du cabinet",
      settingsSubtitle: "Configurez votre profil, bureau, facturation, notifications, IA et exports.",
      sections: {
        profile: "Profil de l'avocat",
        office: "Informations du cabinet",
        localization: "Langue & Région",
        invoices: "Facturation & TND",
        notifications: "Préférences de notifications",
        ai: "Préférences IA (0 €)",
        export: "Export des données & Sauvegarde",
      },
      exportNote:
        "L'export télécharge vos données structurées (CSV/JSON) sur demande. Une sauvegarde (backup) automatique de base de données est gérée au niveau de l'infrastructure PostgreSQL/Supabase et n'est pas configurée ici tant que le projet cloud/Docker n'est pas actif.",
    };
  }

  return {
    analyticsTitle: "تحليلات المكتب",
    analyticsSubtitle:
      "نظرة شاملة على الموكلين والقضايا، الأداء المالي، وحمل العمل من قاعدة البيانات الفعلية.",
    practiceOverview: "نظرة عامة على المكتب",
    financialAnalytics: "التحليلات المالية (المفوتر مقابل المحصّل)",
    workloadAnalytics: "حمل العمل وتوزيع القضايا",
    activityTitle: "سجل النشاط والتدقيق",
    activitySubtitle:
      "سجل غير قابل للتعديل للعمليات المهمة دون كشف أي أسرار أو محتوى وثائق سرية.",
    settingsTitle: "إعدادات مساحة العمل",
    settingsSubtitle: "إدارة الملف الشخصي، بيانات المكتب، اللغة، الفوترة، الإشعارات، الذكاء الاصطناعي، والتصدير.",
    sections: {
      profile: "الملف الشخصي للمحامي",
      office: "معلومات المكتب",
      localization: "اللغة والتوقيت",
      invoices: "إعدادات الفوترة والدينار",
      notifications: "تفضيلات الإشعارات",
      ai: "تفضيلات الذكاء الاصطناعي (مجاني فقط)",
      export: "تصدير البيانات والنسخ الاحتياطي",
    },
    exportNote:
      "تصدير البيانات ينزّل سجلاتك المنظمة (CSV/JSON) عند الطلب، بينما النسخ الاحتياطي الآلي لقاعدة البيانات (Backup) هو إجراء بنية تحتية على مستوى PostgreSQL/Supabase ولا يُعد مفعّلاً ما لم يُربط ويُختبر على الخادم.",
  };
}
