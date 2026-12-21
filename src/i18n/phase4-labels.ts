import type { Locale } from "./config";

export function getPhase4Labels(locale: Locale) {
  if (locale === "fr") {
    return {
      title: "Documents juridiques",
      subtitle:
        "Stockage privé chiffré, extraction de texte, OCR arabe/français, gestion des versions et recherche.",
      uploadTitle: "Téléverser un document",
      dropzoneHint: "Glissez-déposez un fichier ici ou cliquez pour parcourir",
      allowedFormats: "Formats : PDF, DOCX, DOC, JPG, JPEG, PNG, TIFF (max 50 Mo)",
      docTitle: "Titre du document",
      description: "Description",
      category: "Catégorie",
      categories: {
        general: "Général",
        contract: "Contrat",
        pleading: "Mémoire / Requête",
        evidence: "Pièce / Preuve",
        judgment: "Jugement",
        correspondence: "Correspondance",
      },
      searchPlaceholder: "Rechercher dans les titres et textes extraits (AR/FR)...",
      ocrStatus: "Statut OCR",
      ocrStatuses: {
        pending: "En attente",
        processing: "En cours",
        completed: "Terminé",
        failed: "Échec",
        not_required: "Texte natif",
        unsupported: "Non supporté",
      },
      preview: "Aperçu",
      download: "Télécharger (URL signée)",
      newVersion: "Téléverser une nouvelle version",
      versionsTitle: "Historique des versions",
      extractedTextTitle: "Texte extrait / OCR",
      retryOcr: "Réessayer le traitement",
      deleteDoc: "Supprimer le document",
      noPreviewNote:
        "L'aperçu intégré est disponible pour les PDF et les images. Utilisez le bouton de téléchargement sécurisé pour ce format.",
      uploading: "Téléversement et traitement...",
      uploadBtn: "Téléverser",
      openDoc: "Ouvrir",
      empty: "Aucun document trouvé.",
    };
  }

  return {
    title: "الوثائق القانونية",
    subtitle:
      "تخزين خاص مشفر، استخراج النصوص، التعرف الضوئي (OCR) بالعربية والفرنسية، إدارة النسخ والبحث.",
    uploadTitle: "رفع وثيقة جديدة",
    dropzoneHint: "اسحب الملف وأفلته هنا أو انقر لاختيار ملف",
    allowedFormats: "الصيغ المدعومة: PDF, DOCX, DOC, JPG, JPEG, PNG, TIFF (الحد الأقصى 50 ميغابايت)",
    docTitle: "عنوان الوثيقة",
    description: "الوصف",
    category: "التصنيف",
    categories: {
      general: "عام",
      contract: "عقد",
      pleading: "مذكرة / عريضة",
      evidence: "حجة / إثبات",
      judgment: "حكم قضائي",
      correspondence: "مراسلة",
    },
    searchPlaceholder: "ابحث في العناوين والنصوص المستخرجة (عربي/فرنسي)...",
    ocrStatus: "حالة OCR",
    ocrStatuses: {
      pending: "قيد الانتظار",
      processing: "جارٍ المعالجة",
      completed: "مكتمل",
      failed: "فشل",
      not_required: "نص رقمي مباشر",
      unsupported: "غير مدعوم محلياً",
    },
    preview: "معاينة الوثيقة",
    download: "تحميل آمن (رابط موقّت)",
    newVersion: "رفع نسخة جديدة",
    versionsTitle: "سجل النسخ",
    extractedTextTitle: "النص المستخرج / OCR",
    retryOcr: "إعادة محاولة المعالجة",
    deleteDoc: "حذف الوثيقة",
    noPreviewNote:
      "المعاينة المباشرة متاحة لملفات PDF والصور فقط. استخدم زر التحميل الآمن لبقية الصيغ.",
    uploading: "جارٍ الرفع والمعالجة...",
    uploadBtn: "رفع الوثيقة",
    openDoc: "فتح",
    empty: "لا توجد وثائق مطابقة.",
  };
}
