import type { Locale } from "./config";

export function getExtraFeaturesLabels(locale: Locale) {
  if (locale === "fr") {
    return {
      caseFollowUp: {
        title: "Suivi des affaires",
        subtitle:
          "Accès direct au service officiel de consultation des affaires du Ministère de la Justice tunisien.",
        openBtn: "Ouvrir le site de suivi des affaires",
        toggleEmbed: "Afficher l'aperçu intégré (si autorisé par le site)",
        hideEmbed: "Masquer l'aperçu intégré",
        embedFallbackNote:
          "Si le portail officiel bloque l'affichage intégré ou les cookies dans votre navigateur, utilisez le bouton ci-dessus pour l'ouvrir dans un nouvel onglet.",
        disclaimer:
          "Remarque importante : LexOffice AI ne stocke aucun identifiant judiciaire et ne synchronise pas automatiquement les données du portail officiel.",
      },
      dictation: {
        title: "Dictée vocale",
        subtitle:
          "Dictez vos notes juridiques et conclusions en arabe uniquement avec commandes vocales (R, I, M), édition libre et export PDF.",
        docTitleLabel: "Titre du document",
        docTitleDefault: "Note juridique dictée",
        langLabel: "Langue de dictée",
        langArOnly: "Arabe uniquement (RTL)",
        boldToggleLabel: "Gras noir (M)",
        boldActiveLabel: "Gras noir actif",
        shortcutsTitle: "Commandes vocales (prononcez la lettre seule) :",
        shortcutR: "R : ajoute un point (.) en fin de phrase",
        shortcutI: "I : passe à une nouvelle ligne (texte normal)",
        shortcutM: "M : nouvelle ligne en gras noir",
        startBtn: "Démarrer la dictée",
        stopBtn: "Arrêter",
        clearBtn: "Effacer le texte",
        clearConfirm: "Voulez-vous vraiment effacer tout le texte saisi ?",
        copyBtn: "Copier",
        copied: "Copié",
        saveBtn: "Enregistrer en note privée",
        exportPdfBtn: "Exporter en PDF",
        exportingPdf: "Génération PDF...",
        liveTranscriptLabel: "Transcription en cours",
        editorLabel: "Éditeur de texte final (modifiable librement)",
        editorPlaceholder: "Le texte dicté apparaîtra ici. Vous pouvez aussi saisir ou corriger manuellement...",
        privacyNote:
          "Confidentialité : la dictée utilise l'API Web Speech native de votre navigateur. Aucun fichier audio n'est enregistré ni envoyé vers un service d'IA payant.",
        unsupportedBanner:
          "Votre navigateur ne prend pas en charge l'API Web Speech native (essayez Chrome ou Edge récent). Vous pouvez toutefois rédiger, modifier, enregistrer et exporter en PDF ci-dessous.",
        permissionDenied:
          "Accès au microphone refusé. Veuillez autoriser le microphone dans les paramètres du navigateur pour démarrer la dictée.",
        states: {
          ready: "Prêt",
          requesting_permission: "Demande d'autorisation micro...",
          listening: "Écoute en cours...",
          transcribing: "Transcription...",
          stopped: "Arrêté",
          error: "Erreur",
        },
      },
    };
  }

  return {
    caseFollowUp: {
      title: "متابعة القضايا",
      subtitle:
        "وصول مباشر إلى خدمة متابعة مآل القضايا بالموقع الرسمي لوزارة العدل التونسية.",
      openBtn: "فتح موقع متابعة القضايا",
      toggleEmbed: "عرض الموقع مدمجاً هنا (إن سمحت سياسة الموقع)",
      hideEmbed: "إخفاء العرض المدمج",
      embedFallbackNote:
        "في حال منع المتصفح أو الموقع الرسمي العرض المدمج (iframe) أو ملفات الجلسة، استخدم زر «فتح موقع متابعة القضايا» أعلاه للفتح في تبويب مستقل.",
      disclaimer:
        "تنبيه مهم: لا يقوم LexOffice AI بتخزين بيانات الدخول القضائية ولا يدّعي المزامنة التلقائية مع موقع وزارة العدل.",
    },
    dictation: {
      title: "الإملاء الصوتي",
      subtitle:
        "أملِ ملاحظاتك القانونية وعرائضك باللغة العربية فقط مع الاختصارات الصوتية (R و I و M) والتحرير الحر والتصدير إلى PDF.",
      docTitleLabel: "عنوان الوثيقة",
      docTitleDefault: "مذكرة قانونية بالإملاء الصوتي",
      langLabel: "لغة الإملاء",
      langArOnly: "العربية فقط (RTL)",
      boldToggleLabel: "خط أسود غليظ (M)",
      boldActiveLabel: "الخط الأسود الغليظ مفعّل",
      shortcutsTitle: "الاختصارات الصوتية (انطق اسم الحرف مستقلاً):",
      shortcutR: "R : إضافة نقطة (.) في نهاية الجملة الحالية",
      shortcutI: "I : الانتقال إلى سطر جديد (نص عادي)",
      shortcutM: "M : سطر جديد بخط أسود غليظ",
      startBtn: "بدء الإملاء الصوتي",
      stopBtn: "إيقاف التسجيل",
      clearBtn: "مسح النص",
      clearConfirm: "هل أنت متأكد من رغبتك في مسح النص بالكامل؟",
      copyBtn: "نسخ النص",
      copied: "تم النسخ",
      saveBtn: "حفظ كملاحظة خاصة",
      exportPdfBtn: "تصدير PDF",
      exportingPdf: "جارٍ إنشاء PDF...",
      liveTranscriptLabel: "التفريغ الصوتي المباشر",
      editorLabel: "المحرر النهائي (قابل للتعديل والحفظ)",
      editorPlaceholder: "سيظهر النص المفرّغ هنا، ويمكنك تعديله أو إضافة فقرات يدوياً في أي وقت...",
      privacyNote:
        "الخصوصية: يعتمد الإملاء على واجهة Web Speech المدمجة في المتصفح. لا يتم حفظ أي تسجيلات صوتية ولا إرسال النصوص إلى خدمات AI مدفوعة.",
      unsupportedBanner:
        "متصفحك الحالي لا يدعم واجهة التعرف الصوتي المدمجة (يُفضّل Chrome أو Edge الحديث). يمكنك مع ذلك الكتابة والتحرير والحفظ والتصدير إلى PDF من هنا.",
      permissionDenied:
        "تم رفض إذن الميكروفون. يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح لبدء الإملاء.",
      states: {
        ready: "جاهز",
        requesting_permission: "جارٍ طلب إذن الميكروفون...",
        listening: "جارٍ الاستماع...",
        transcribing: "جارٍ التفريغ الصوتي...",
        stopped: "متوقف",
        error: "حدث خطأ",
      },
    },
  };
}
