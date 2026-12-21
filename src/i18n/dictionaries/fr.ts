export const frDictionary = {
  common: {
    appName: "LexOffice AI",
    tagline:
      "Plateforme de gestion de cabinet d'avocats et assistant juridique IA en Tunisie",
    phaseBadge: "Phase 1 — Fondation & Interface",
    languageLabel: "Langue",
    switchToFr: "Français",
    switchToAr: "العربية",
    openDashboard: "Aperçu du tableau de bord",
    signIn: "Connexion",
    createAccount: "Créer un cabinet",
    backToHome: "Retour à l'accueil",
    modulePendingTitle: "Module planifié pour les phases suivantes",
    modulePendingBody:
      "La structure de cette page est prête pour la Phase 1. La persistance réelle et les règles RLS seront connectées durant les Phases 2 à 6.",
    statusPlanned: "Planifié",
    statusActiveShell: "Structure prête",
    mobileMenuOpen: "Ouvrir le menu",
    mobileMenuClose: "Fermer le menu",
  },
  nav: {
    dashboard: "Tableau de bord",
    clients: "Clients",
    cases: "Affaires",
    tasks: "Tâches",
    calendar: "Agenda & Audiences",
    notes: "Notes",
    documents: "Documents juridiques",
    finance: "Finances & Facturation",
    aiAssistant: "Assistant Juridique IA",
    analytics: "Analyses",
    team: "Équipe",
    settings: "Paramètres",
  },
  marketing: {
    badge: "Conçu pour les avocats en Tunisie",
    heroTitle:
      "Gérez votre cabinet avec rigueur et sécurité, appuyé par une IA juridique",
    heroSubtitle:
      "Plateforme SaaS multi-tenant pour gérer affaires, clients, audiences, documents et facturation en arabe et en français avec isolation stricte des données.",
    primaryCta: "Accès cabinet",
    secondaryCta: "Explorer l'architecture",
    pillarsTitle: "Piliers de la plateforme",
    pillars: [
      {
        title: "Gestion des affaires et clients",
        description:
          "Suivi des références, audiences, délais et parties avec une classification hybride adaptée aux juridictions tunisiennes.",
      },
      {
        title: "Documents privés & OCR",
        description:
          "Stockage chiffré avec extraction de texte arabe/français et gestion des versions.",
      },
      {
        title: "IA juridique maîtrisée",
        description:
          "Assistant sans API payante, respectant strictement vos permissions et sans invention de textes.",
      },
      {
        title: "Sécurité & isolation multi-tenant",
        description:
          "Isolation complète par cabinet via PostgreSQL RLS et contrôle d'accès granulaire.",
      },
    ],
  },
  auth: {
    loginTitle: "Connexion à votre cabinet",
    loginSubtitle:
      "Saisissez vos identifiants professionnels pour accéder à LexOffice AI.",
    registerTitle: "Configuration du compte avocat",
    registerSubtitle: "Espace privé dédié à un seul avocat avec isolation stricte des données.",
    emailLabel: "E-mail professionnel",
    emailPlaceholder: "avocat@cabinet.tn",
    passwordLabel: "Mot de passe",
    passwordPlaceholder: "••••••••",
    barNumberLabel: "Numéro d'inscription au barreau (optionnel)",
    barNumberPlaceholder: "Ex : 12345",
    fullNameLabel: "Nom complet",
    fullNamePlaceholder: "Maître ...",
    submitLogin: "Se connecter",
    submitRegister: "Créer le compte avocat",
    registrationClosedNotice:
      "Le compte avocat est déjà initialisé. L'inscription publique est fermée.",
    noAccount: "Pas encore de compte ?",
    hasAccount: "Déjà inscrit ?",
    forgotPasswordLink: "Mot de passe oublié ?",
    forgotPasswordTitle: "Récupération du mot de passe",
    forgotPasswordSubtitle: "Saisissez votre e-mail pour recevoir un lien de réinitialisation.",
    submitForgotPassword: "Envoyer le lien",
    resetPasswordTitle: "Nouveau mot de passe",
    resetPasswordSubtitle: "Choisissez un mot de passe d'au moins 8 caractères.",
    submitResetPassword: "Mettre à jour",
    signOut: "Déconnexion",
    supabaseUnconfiguredNotice:
      "Les variables Supabase locales (.env.local) ne sont pas encore configurées.",
  },
  dashboard: {
    welcomeTitle: "Espace de travail du cabinet",
    welcomeSubtitle:
      "Structure du tableau de bord Phase 1 — prête pour la connexion base de données en Phase 2.",
    kpis: [
      { label: "Affaires actives", value: "—", hint: "Connecté en Phase 3" },
      { label: "Prochaines audiences", value: "—", hint: "Connecté en Phase 3" },
      { label: "Documents archivés", value: "—", hint: "Connecté en Phase 4" },
      { label: "Factures en attente", value: "—", hint: "Connecté en Phase 6" },
    ],
    recentCasesTitle: "Registre des affaires",
    recentCasesEmpty:
      "Aucune affaire affichée pour le moment. Ce tableau sera relié aux données réelles et à l'isolation RLS en Phase 3.",
    upcomingTitle: "Audiences & tâches à venir",
    upcomingEmpty:
      "Le calendrier des audiences et rappels apparaîtra ici après l'activation de la base de données (Phases 2–3).",
    tableHeaders: {
      reference: "Référence",
      client: "Client",
      court: "Juridiction",
      stage: "Étape",
    },
  },
  lexi: {
    name: "Lexi",
    role: "Compagnon juridique",
    toggleLabel: "Ouvrir l'assistant Lexi",
    minimizeLabel: "Réduire",
    closeLabel: "Masquer",
    restoreLabel: "Afficher Lexi",
    phaseNote: "Aperçu Phase 1 — aucune API IA payante",
    contexts: {
      marketing:
        "Bonjour ! Je suis Lexi. Cette page présente l'architecture de LexOffice AI pour les cabinets tunisiens. Vous pouvez basculer entre Arabe (RTL) et Français (LTR) en haut.",
      auth:
        "En Phase 2, la connexion, la vérification d'e-mail et la création de cabinet seront activées de manière sécurisée via Supabase Auth.",
      dashboard:
        "Voici votre tableau de bord principal. Il centralisera les indicateurs, affaires et audiences selon vos autorisations.",
      clients:
        "Le module Clients gère les particuliers et entreprises ainsi que leurs dossiers et documents associés.",
      cases:
        "Le module Affaires prendra en charge les catégories tunisiennes, étapes personnalisables, audiences et chronologie.",
      documents:
        "Le module Documents stockera vos fichiers en espace privé avec OCR arabe/français et URLs signées temporaires.",
      calendar:
        "Suivez ici les rendez-vous, audiences et tâches assignées à l'équipe.",
      tasks: "Gérez vos tâches juridiques personnelles, priorités et échéances.",
      notes: "Rédigez et recherchez des notes privées liées aux clients et affaires.",
      finance:
        "Le module Finances gère factures, paiements, dépenses et rapports en TND.",
      aiAssistant:
        "L'assistant juridique utilisera uniquement des modèles gratuits ou locaux, avec validation humaine obligatoire.",
      analytics:
        "Les analyses présenteront la charge de travail, les affaires et les indicateurs financiers.",
      team:
        "Gestion de l'équipe et des rôles (Owner, Admin, Lawyer, Secretary) avec permissions granulaires.",
      settings:
        "Paramètres du cabinet, langue par défaut et configuration des étapes juridiques.",
      caseFollowUp:
        "Accédez directement au portail officiel du Ministère de la Justice tunisien pour consulter le suivi des affaires.",
      dictation:
        "Dictez vos notes et correspondances en arabe ou en français, modifiez-les librement et exportez-les en PDF sécurisé.",
    },
  },
} as const;
