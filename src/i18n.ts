import type { AppLang } from './types';

export interface Translations {
  // Navigation & Top actions
  navMenu: string;
  navCart: string;
  fullMenu: string;
  backLabel: string;
  closeLabel: string;
  searchLabel: string;
  searchPlaceholder: string;
  languageLabel: string;
  accountLabel: string;
  signInShort: string;
  openDrawerLabel: string;
  recentPreviewLabel: string;

  // Service & Table
  table: string;
  counter: string;
  tableService: string;
  changeTable: string;
  selectTableTitle: string;
  selectTableSubtitle: string;
  confirmTable: string;
  takeawayOrCounter: string;

  // Status & Hours
  openToAll: string;
  closed: string;
  openingHoursTitle: string;
  todayLabel: string;
  showFullWeek: string;
  hideFullWeek: string;
  days: Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', string>;

  // Home & Discovery
  heroTagline: string;
  orderNow: string;
  quickFiltersTitle: string;
  featuredTitle: string;
  popularTitle: string;
  exploreCategories: string;
  exploreMenuCta: string;
  allCategories: string;
  availableCount: (n: number) => string;

  // Auth & SideDrawer
  loginTab: string;
  registerTab: string;
  walletTitle: string;
  wifiBtn: string;
  waiterBtn: string;
  allMenuBtn: string;
  mapDirectionsBtn: string;
  callUsBtn: string;
  googleReviewTitle: string;
  googleReviewSubtitle: string;
  googleReviewCta: string;

  // Client Auth View
  authTitle: string;
  authSubtitle: string;
  authAccountTitle: string;
  authSignedInAs: string;
  authOpenWallet: string;
  authLogout: string;
  authSwitchAccount: string;
  authGoogleBtn: string;
  authAppleBtn: string;
  authOrEmail: string;
  authFullName: string;
  authFullNamePlaceholder: string;
  authEmail: string;
  authEmailPlaceholder: string;
  authPhoneOptional: string;
  authBirthDate: string;
  authBirthHint: string;
  authSubmitLogin: string;
  authSubmitRegister: string;
  authForgotPasswordBtn: string;
  authResetTitle: string;
  authResetSendCode: string;
  authResetCodePlaceholder: string;
  authResetNewPassPlaceholder: string;
  authResetConfirmBtn: string;
  authValidationNameEmail: string;
  authSignedInToast: (name: string) => string;

  // Browse & Item Detail
  browseTitle: string;
  filtersBtn: string;
  clearFilters: string;
  sortAll: string;
  sortBestseller: string;
  sortNew: string;
  sortPriceAsc: string;
  bestsellerBadge: string;
  newBadge: string;
  unavailableBadge: string;
  emptyBrowseTitle: string;
  emptyBrowseHint: string;
  itemSizeLabel: string;
  itemSugarLabel: string;
  sugarNone: string;
  sugarLight: string;
  sugarNormal: string;
  sugarExtra: string;
  itemExtrasLabel: string;
  itemNoteLabel: string;
  itemNotePlaceholder: string;
  addToCartBtn: string;

  // Cart & Order
  cartTitle: string;
  cartEmptyTitle: string;
  cartEmptySubtitle: string;
  cartBrowseCta: string;
  cartTableLabel: string;
  cartModeTable: string;
  cartModeCounter: string;
  cartOrderNote: string;
  cartOrderNotePlaceholder: string;
  cartSubtotal: string;
  cartTotal: string;
  cartItemsLabel: (n: number) => string;
  checkoutBtn: string;
  checkoutSending: string;

  // Receipt Screen
  receiptHeaderBadge: string;
  receiptSlideHint: string;
  receiptDetachedBadge: string;
  receiptOrderNum: string;
  receiptTableLabel: string;
  receiptCounterLabel: string;
  receiptTotalLabel: string;
  receiptFollowBtn: string;
  receiptDownloadBtn: string;
  receiptMenuBtn: string;
  receiptItemsCount: (n: number) => string;

  // Tracking Screen
  trackingTitle: string;
  trackingSubtitle: string;
  trackingStepPending: string;
  trackingStepPendingDesc: string;
  trackingStepPreparing: string;
  trackingStepPreparingDesc: string;
  trackingStepServed: string;
  trackingStepServedDesc: string;
  trackingNewOrderBtn: string;
  trackingHomeBtn: string;

  // Cafe Utilities Modals (Wi-Fi & Waiter)
  wifiTitle: string;
  wifiSubtitle: string;
  wifiRevealBtn: string;
  wifiHideBtn: string;
  wifiCopyBtn: string;
  wifiCopiedBtn: string;
  wifiNetworkLabel: string;
  wifiPasswordLabel: string;
  waiterTitle: string;
  waiterSubtitle: string;
  waiterReasonBill: string;
  waiterReasonWater: string;
  waiterReasonHelp: string;
  waiterReasonClean: string;
  waiterNotePlaceholder: string;
  waiterSendBtn: string;
  waiterSentTitle: string;
  waiterSentDesc: string;
  waiterAlreadyPendingTitle: string;
  waiterAlreadyPendingDesc: string;
  waiterWaitingBadge: string;
  waiterTableLockedHint: string;

  // Loyalty & Wallet View
  walletHeaderSubtitle: string;
  walletMemberBadge: string;
  walletPointsLabel: string;
  walletStampsLabel: string;
  walletVisitsLabel: string;
  walletTapToCycle: string;
  walletQrTitle: string;
  walletQrHint: string;
  walletReplayQr: string;
  walletAppleBtn: string;
  walletGoogleBtn: string;
  walletNativeStatusTitle: string;
  walletPushTitle: string;
  walletPushEnabled: string;
  walletPushEnableBtn: string;
  walletPushClosedHint: string;
  walletProximityTitle: string;
  walletProximityHint: string;
  walletProximityActive: string;
  walletProximityTriggered: string;
  walletProximityArmed: string;
  walletProximityDenied: string;
  walletNotificationsTitle: string;
  walletNoNotifications: string;
  walletOffersTitle: string;
  walletConnectPromptTitle: string;
  walletConnectPromptSubtitle: string;
  walletConnectPromptBtn: string;
  walletCardBirthdayTitle: string;
  walletCardBirthdaySub: string;
  walletCardStreakTitle: string;
  walletCardStreakSub: string;
  walletWeeklyGiftLabel: (gift: string) => string;
  walletWeeklyGiftUnlocked: (gift: string) => string;
  walletCardStampTitle: string;
  walletCardStampSub: string;
  walletEditProfileBtn: string;
  popupBadge: string;
  popupTitle: string;
  popupSubtitle: string;
  popupCta: string;
  popupDismiss: string;
  developedBy: string;
}

export const TRANSLATIONS: Record<AppLang, Translations> = {
  fr: {
    navMenu: 'Menu',
    navCart: 'Panier',
    fullMenu: 'Toute la carte',
    backLabel: 'Retour',
    closeLabel: 'Fermer',
    searchLabel: 'Rechercher',
    searchPlaceholder: 'Espresso, matcha, brunch, smoothie...',
    languageLabel: 'Langue',
    accountLabel: 'Mon compte',
    signInShort: 'Connexion',
    openDrawerLabel: 'Ouvrir le menu latéral',
    recentPreviewLabel: 'Aperçu article récent',

    table: 'Table',
    counter: 'Comptoir',
    tableService: 'Service en salle',
    changeTable: 'Changer ma table',
    selectTableTitle: 'Choisissez votre table',
    selectTableSubtitle: 'Indiquez votre emplacement pour un service rapide',
    confirmTable: 'Confirmer',
    takeawayOrCounter: 'Au comptoir / À emporter',

    openToAll: 'Ouvert à tous',
    closed: 'Fermé',
    openingHoursTitle: 'Horaires',
    todayLabel: "Aujourd'hui",
    showFullWeek: 'Voir toute la semaine',
    hideFullWeek: 'Masquer la semaine',
    days: {
      mon: 'Lun',
      tue: 'Mar',
      wed: 'Mer',
      thu: 'Jeu',
      fri: 'Ven',
      sat: 'Sam',
      sun: 'Dim',
    },

    heroTagline: 'Café & Salon de Thé — Kairouan',
    orderNow: 'Découvrir la carte',
    quickFiltersTitle: 'Catégories',
    featuredTitle: 'Créations Signatures',
    popularTitle: 'Nos Incontournables',
    exploreCategories: 'Explorer par envie',
    exploreMenuCta: 'Voir toute la carte',
    allCategories: 'Tous',
    availableCount: (n) => `${n} créations disponibles`,

    loginTab: 'Connexion',
    registerTab: 'Inscription',
    walletTitle: 'Carte Fidélité',
    wifiBtn: 'Wi-Fi',
    waiterBtn: 'Serveur',
    allMenuBtn: 'Toute la carte',
    mapDirectionsBtn: 'Ouvrir sur Google Maps',
    callUsBtn: 'Appeler le café',
    googleReviewTitle: 'Votre avis compte pour nous',
    googleReviewSubtitle: 'Partagez votre expérience Click’airouan sur Google',
    googleReviewCta: 'Laisser un avis Google',

    authTitle: 'Club Click’airouan',
    authSubtitle: 'Cumulez vos tampons café et recevez nos offres privilèges.',
    authAccountTitle: 'Mon Espace Membre',
    authSignedInAs: 'Connecté en tant que',
    authOpenWallet: 'Ouvrir ma Carte Fidélité',
    authLogout: 'Se déconnecter',
    authSwitchAccount: 'Changer de compte',
    authGoogleBtn: 'Continuer avec Google',
    authAppleBtn: 'Continuer avec Apple',
    authOrEmail: 'ou avec votre email',
    authFullName: 'Nom complet',
    authFullNamePlaceholder: 'Votre nom complet',
    authEmail: 'Adresse email',
    authEmailPlaceholder: 'votre@email.com',
    authPhoneOptional: 'Téléphone (optionnel)',
    authBirthDate: 'Date de naissance',
    authBirthHint: 'Pour débloquer vos cadeaux annuels',
    authSubmitLogin: 'Accéder à ma carte',
    authSubmitRegister: 'Créer mon compte membre',
    authForgotPasswordBtn: 'Mot de passe oublié ?',
    authResetTitle: 'Réinitialiser le mot de passe',
    authResetSendCode: 'Envoyer un code par e-mail',
    authResetCodePlaceholder: 'Code à 6 chiffres',
    authResetNewPassPlaceholder: 'Nouveau mot de passe',
    authResetConfirmBtn: 'Valider le nouveau mot de passe',
    authValidationNameEmail: 'Veuillez saisir votre nom et votre adresse email.',
    authSignedInToast: (name) => `Bienvenue ${name} ! Carte prête.`,

    browseTitle: 'Ma Carte',
    filtersBtn: 'Filtres',
    clearFilters: 'Tout afficher',
    sortAll: 'Tous',
    sortBestseller: 'Best-sellers',
    sortNew: 'Nouveautés',
    sortPriceAsc: 'Prix croissant',
    bestsellerBadge: 'Best-seller',
    newBadge: 'Nouveau',
    unavailableBadge: 'Épuisé',
    emptyBrowseTitle: 'Aucun article trouvé',
    emptyBrowseHint: 'Essayez une autre recherche ou réinitialisez les filtres.',
    itemSizeLabel: 'Format',
    itemSugarLabel: 'Niveau de sucre',
    sugarNone: 'Sans sucre',
    sugarLight: 'Léger',
    sugarNormal: 'Normal',
    sugarExtra: 'Doux',
    itemExtrasLabel: 'Suppléments',
    itemNoteLabel: 'Instructions spéciales',
    itemNotePlaceholder: 'Ex: lait d’avoine, peu de glaçons...',
    addToCartBtn: 'Ajouter au panier',

    cartTitle: 'Mon Panier',
    cartEmptyTitle: 'Votre panier est vide',
    cartEmptySubtitle: 'Explorez nos cafés d’exception, brunchs et pâtisseries maison.',
    cartBrowseCta: 'Parcourir la carte',
    cartTableLabel: 'Mode de service',
    cartModeTable: 'Service à table',
    cartModeCounter: 'Retrait au comptoir',
    cartOrderNote: 'Note pour le barista',
    cartOrderNotePlaceholder: 'Allergies, service simultané...',
    cartSubtotal: 'Sous-total',
    cartTotal: 'Total TTC',
    cartItemsLabel: (n) => `${n} article${n > 1 ? 's' : ''}`,
    checkoutBtn: 'Valider la commande',
    checkoutSending: 'Envoi en cours...',

    receiptHeaderBadge: 'Commande confirmée',
    receiptSlideHint: 'Glissez le ticket vers le bas pour le détacher',
    receiptDetachedBadge: 'Reçu enregistré',
    receiptOrderNum: 'Commande',
    receiptTableLabel: 'Table',
    receiptCounterLabel: 'Comptoir',
    receiptTotalLabel: 'Total payé',
    receiptFollowBtn: 'Suivre',
    receiptDownloadBtn: 'Imprimer / PDF',
    receiptMenuBtn: 'Menu',
    receiptItemsCount: (n) => `${n} article${n > 1 ? 's' : ''}`,

    trackingTitle: 'Suivi en direct',
    trackingSubtitle: 'Votre commande est préparée avec soin par nos baristas.',
    trackingStepPending: 'Commande reçue',
    trackingStepPendingDesc: 'Transmise à l’équipe du comptoir.',
    trackingStepPreparing: 'En préparation',
    trackingStepPreparingDesc: 'Extraction et dressage en cours.',
    trackingStepServed: 'Prête & Servie',
    trackingStepServedDesc: 'Bonne dégustation chez Click’airouan.',
    trackingNewOrderBtn: 'Nouvelle commande',
    trackingHomeBtn: 'Retour à l’accueil',

    wifiTitle: 'Wi-Fi Gratuit',
    wifiSubtitle: 'Connectez-vous au réseau haute vitesse du café',
    wifiRevealBtn: 'Révéler le mot de passe',
    wifiHideBtn: 'Masquer le mot de passe',
    wifiCopyBtn: 'Copier le mot de passe',
    wifiCopiedBtn: 'Mot de passe copié',
    wifiNetworkLabel: 'Réseau (SSID)',
    wifiPasswordLabel: 'Mot de passe',

    waiterTitle: 'Appeler un serveur',
    waiterSubtitle: 'Votre demande est envoyée instantanément en salle',
    waiterReasonBill: 'Addition',
    waiterReasonWater: 'Eau / Verres',
    waiterReasonHelp: 'Assistance',
    waiterReasonClean: 'Nettoyer la table',
    waiterNotePlaceholder: 'Précision pour le serveur (optionnel)...',
    waiterSendBtn: 'Envoyer l’appel en salle',
    waiterSentTitle: 'Serveur prévenu !',
    waiterSentDesc: 'Un membre de l’équipe arrive vers votre table.',
    waiterAlreadyPendingTitle: 'Appel déjà envoyé',
    waiterAlreadyPendingDesc: 'Votre serveur a déjà été notifié pour cette table. Vous pourrez renvoyer un appel dès qu’il aura répondu.',
    waiterWaitingBadge: 'En attente de réponse',
    waiterTableLockedHint: 'Changer de table depuis le menu',

    walletHeaderSubtitle: 'Pass Fidélité & Privilèges',
    walletMemberBadge: 'Membre Click’airouan',
    walletPointsLabel: 'Points',
    walletStampsLabel: 'Tampons',
    walletVisitsLabel: 'Visites',
    walletTapToCycle: 'Touchez une carte pour l’afficher devant',
    walletQrTitle: 'Code Membre',
    walletQrHint: 'Présentez au serveur',
    walletReplayQr: 'Rejouer l’animation',
    walletAppleBtn: 'Ajouter à Apple Wallet',
    walletGoogleBtn: 'Ajouter à Google Wallet',
    walletNativeStatusTitle: 'Pass Mobile',
    walletPushTitle: 'Alertes & Offres',
    walletPushEnabled: 'Notifications actives (même app fermée)',
    walletPushEnableBtn: 'Activer les notifications',
    walletPushClosedHint: 'Recevez vos tampons et invitations en temps réel sur l’écran verrouillé.',
    walletProximityTitle: 'Offres de Proximité GPS',
    walletProximityHint: 'Recevez un e-mail & rappel automatique quand vous passez près du café.',
    walletProximityActive: 'Proximité GPS activée',
    walletProximityTriggered: 'Vous êtes près du salon — offre envoyée par e-mail !',
    walletProximityArmed: 'Alertes proximité prêtes dès que vous approchez du café.',
    walletProximityDenied: 'Activez la localisation dans votre navigateur pour recevoir les offres de proximité.',
    walletNotificationsTitle: 'Messages du café',
    walletNoNotifications: 'Aucune alerte pour le moment.',
    walletOffersTitle: 'Avantages du Club',
    walletConnectPromptTitle: 'Connectez votre carte',
    walletConnectPromptSubtitle: 'Accédez à votre pass, QR personnel et récompenses.',
    walletConnectPromptBtn: 'Se connecter / Créer un compte',
    walletCardBirthdayTitle: 'Avantages Club',
    walletCardBirthdaySub: 'Privilèges saisonniers & offres privées',
    walletCardStreakTitle: 'Série Régularité',
    walletCardStreakSub: 'Chaque visite augmente votre statut',
    walletWeeklyGiftLabel: (gift) => `Objectif 7/7 : ${gift}`,
    walletWeeklyGiftUnlocked: (gift) => `7/7 complété ! Cadeau débloqué : ${gift}`,
    walletCardStampTitle: 'Carte 10 Tampons',
    walletCardStampSub: 'Le 10e café offert au comptoir',
    walletEditProfileBtn: 'Mon compte',
    popupBadge: 'Offre de bienvenue',
    popupTitle: 'Votre 1er tampon café + -10%',
    popupSubtitle: 'Offert sur votre première pause chez Click’airouan. Votre carte vous attend déjà.',
    popupCta: 'Activer mon -10% & 1er tampon',
    popupDismiss: 'Continuer sans offre',
    developedBy: 'Conçu avec passion par',
  },

  en: {
    navMenu: 'Menu',
    navCart: 'Cart',
    fullMenu: 'Full menu',
    backLabel: 'Back',
    closeLabel: 'Close',
    searchLabel: 'Search',
    searchPlaceholder: 'Espresso, matcha, brunch, smoothie...',
    languageLabel: 'Language',
    accountLabel: 'Account',
    signInShort: 'Sign in',
    openDrawerLabel: 'Open navigation drawer',
    recentPreviewLabel: 'Recent item preview',

    table: 'Table',
    counter: 'Counter',
    tableService: 'Table service',
    changeTable: 'Change table',
    selectTableTitle: 'Choose your table',
    selectTableSubtitle: 'Let us know where you are seated for fast service',
    confirmTable: 'Confirm',
    takeawayOrCounter: 'Counter pickup / Takeaway',

    openToAll: 'Open now',
    closed: 'Closed',
    openingHoursTitle: 'Opening Hours',
    todayLabel: 'Today',
    showFullWeek: 'Show full week',
    hideFullWeek: 'Hide schedule',
    days: {
      mon: 'Mon',
      tue: 'Tue',
      wed: 'Wed',
      thu: 'Thu',
      fri: 'Fri',
      sat: 'Sat',
      sun: 'Sun',
    },

    heroTagline: 'Specialty Coffee & Lounge — Kairouan',
    orderNow: 'Explore menu',
    quickFiltersTitle: 'Categories',
    featuredTitle: 'Signature Creations',
    popularTitle: 'House Favorites',
    exploreCategories: 'Browse by mood',
    exploreMenuCta: 'View full menu',
    allCategories: 'All',
    availableCount: (n) => `${n} items available`,

    loginTab: 'Sign in',
    registerTab: 'Sign up',
    walletTitle: 'Loyalty Card',
    wifiBtn: 'Wi-Fi',
    waiterBtn: 'Waiter',
    allMenuBtn: 'Full menu',
    mapDirectionsBtn: 'Open in Google Maps',
    callUsBtn: 'Call the cafe',
    googleReviewTitle: 'Enjoyed your visit?',
    googleReviewSubtitle: 'Share your Click’airouan experience on Google',
    googleReviewCta: 'Leave a Google review',

    authTitle: 'Click’airouan Club',
    authSubtitle: 'Collect coffee stamps and unlock exclusive member perks.',
    authAccountTitle: 'Member Account',
    authSignedInAs: 'Signed in as',
    authOpenWallet: 'Open Loyalty Wallet',
    authLogout: 'Sign out',
    authSwitchAccount: 'Switch account',
    authGoogleBtn: 'Continue with Google',
    authAppleBtn: 'Continue with Apple',
    authOrEmail: 'or with your email',
    authFullName: 'Full name',
    authFullNamePlaceholder: 'Your full name',
    authEmail: 'Email address',
    authEmailPlaceholder: 'you@email.com',
    authPhoneOptional: 'Phone (optional)',
    authBirthDate: 'Birth date',
    authBirthHint: 'To personalize annual surprises',
    authSubmitLogin: 'Access my card',
    authSubmitRegister: 'Create member account',
    authForgotPasswordBtn: 'Forgot password?',
    authResetTitle: 'Reset password',
    authResetSendCode: 'Send verification code',
    authResetCodePlaceholder: '6-digit code',
    authResetNewPassPlaceholder: 'New password',
    authResetConfirmBtn: 'Update password',
    authValidationNameEmail: 'Please enter your name and email address.',
    authSignedInToast: (name) => `Welcome ${name}! Card ready.`,

    browseTitle: 'Our Menu',
    filtersBtn: 'Filters',
    clearFilters: 'Show all',
    sortAll: 'All',
    sortBestseller: 'Best-sellers',
    sortNew: 'New arrivals',
    sortPriceAsc: 'Price low to high',
    bestsellerBadge: 'Best-seller',
    newBadge: 'New',
    unavailableBadge: 'Sold out',
    emptyBrowseTitle: 'No items match your filter',
    emptyBrowseHint: 'Try another search query or reset your active filters.',
    itemSizeLabel: 'Size',
    itemSugarLabel: 'Sugar level',
    sugarNone: 'No sugar',
    sugarLight: 'Light',
    sugarNormal: 'Regular',
    sugarExtra: 'Sweet',
    itemExtrasLabel: 'Add-ons',
    itemNoteLabel: 'Special instructions',
    itemNotePlaceholder: 'E.g. oat milk, light ice...',
    addToCartBtn: 'Add to cart',

    cartTitle: 'Your Cart',
    cartEmptyTitle: 'Your cart is empty',
    cartEmptySubtitle: 'Explore our signature coffees, brunches, and pastries.',
    cartBrowseCta: 'Browse menu',
    cartTableLabel: 'Service mode',
    cartModeTable: 'Table service',
    cartModeCounter: 'Counter pickup',
    cartOrderNote: 'Note for the barista',
    cartOrderNotePlaceholder: 'Allergies, serve together...',
    cartSubtotal: 'Subtotal',
    cartTotal: 'Total',
    cartItemsLabel: (n) => `${n} item${n > 1 ? 's' : ''}`,
    checkoutBtn: 'Place order',
    checkoutSending: 'Sending order...',

    receiptHeaderBadge: 'Order confirmed',
    receiptSlideHint: 'Slide receipt downward to detach',
    receiptDetachedBadge: 'Receipt saved',
    receiptOrderNum: 'Order',
    receiptTableLabel: 'Table',
    receiptCounterLabel: 'Counter',
    receiptTotalLabel: 'Total paid',
    receiptFollowBtn: 'Track order',
    receiptDownloadBtn: 'Print / PDF',
    receiptMenuBtn: 'Menu',
    receiptItemsCount: (n) => `${n} item${n > 1 ? 's' : ''}`,

    trackingTitle: 'Live Order Status',
    trackingSubtitle: 'Your order is freshly crafted by our baristas.',
    trackingStepPending: 'Order received',
    trackingStepPendingDesc: 'Sent to our counter bar.',
    trackingStepPreparing: 'In preparation',
    trackingStepPreparingDesc: 'Brewing and plating underway.',
    trackingStepServed: 'Ready & Served',
    trackingStepServedDesc: 'Enjoy your moment at Click’airouan.',
    trackingNewOrderBtn: 'Order more',
    trackingHomeBtn: 'Back home',

    wifiTitle: 'Free Wi-Fi',
    wifiSubtitle: 'Connect to the cafe high-speed wireless network',
    wifiRevealBtn: 'Reveal password',
    wifiHideBtn: 'Hide password',
    wifiCopyBtn: 'Copy password',
    wifiCopiedBtn: 'Password copied',
    wifiNetworkLabel: 'Network (SSID)',
    wifiPasswordLabel: 'Password',

    waiterTitle: 'Call a Waiter',
    waiterSubtitle: 'Your request goes straight to our floor team',
    waiterReasonBill: 'The bill',
    waiterReasonWater: 'Water / Glasses',
    waiterReasonHelp: 'Assistance',
    waiterReasonClean: 'Clean the table',
    waiterNotePlaceholder: 'Optional note for the waiter...',
    waiterSendBtn: 'Notify floor team',
    waiterSentTitle: 'Team notified!',
    waiterSentDesc: 'A team member is heading to your table now.',
    waiterAlreadyPendingTitle: 'Waiter already called',
    waiterAlreadyPendingDesc: 'Your waiter has already been notified for this table. You can send another request once they respond.',
    waiterWaitingBadge: 'Awaiting waiter response',
    waiterTableLockedHint: 'Change table from the main menu',

    walletHeaderSubtitle: 'Loyalty Pass & Perks',
    walletMemberBadge: 'Click’airouan Member',
    walletPointsLabel: 'Points',
    walletStampsLabel: 'Stamps',
    walletVisitsLabel: 'Visits',
    walletTapToCycle: 'Tap any card to bring it to the front',
    walletQrTitle: 'Member Pass QR',
    walletQrHint: 'Show to waiter to stamp',
    walletReplayQr: 'Replay animation',
    walletAppleBtn: 'Add to Apple Wallet',
    walletGoogleBtn: 'Add to Google Wallet',
    walletNativeStatusTitle: 'Mobile Wallet',
    walletPushTitle: 'Alerts & Offers',
    walletPushEnabled: 'Push active (works when closed)',
    walletPushEnableBtn: 'Enable closed-app push',
    walletPushClosedHint: 'Receive stamps and VIP drops right on your lock screen.',
    walletProximityTitle: 'Nearby GPS Offers',
    walletProximityHint: 'Get automatic emails & invites whenever you approach the cafe.',
    walletProximityActive: 'GPS Proximity Armed',
    walletProximityTriggered: 'You are near the cafe — VIP invite sent to your inbox!',
    walletProximityArmed: 'Nearby alerts armed for your next walk past the cafe.',
    walletProximityDenied: 'Allow location access in browser settings for nearby cafe alerts.',
    walletNotificationsTitle: 'Cafe Inbox',
    walletNoNotifications: 'No messages yet.',
    walletOffersTitle: 'Club Rewards',
    walletConnectPromptTitle: 'Connect your pass',
    walletConnectPromptSubtitle: 'Access your personal QR pass, stamps, and rewards.',
    walletConnectPromptBtn: 'Sign in / Create account',
    walletCardBirthdayTitle: 'Club Privileges',
    walletCardBirthdaySub: 'Seasonal perks & exclusive invitations',
    walletCardStreakTitle: 'Visit Streak',
    walletCardStreakSub: 'Every visit levels up your rewards',
    walletWeeklyGiftLabel: (gift) => `7/7 Goal: ${gift}`,
    walletWeeklyGiftUnlocked: (gift) => `7/7 complete! Gift unlocked: ${gift}`,
    walletCardStampTitle: '10-Stamp Coffee Card',
    walletCardStampSub: '10th drink on the house at the bar',
    walletEditProfileBtn: 'Account',
    popupBadge: 'Welcome gift',
    popupTitle: 'Your 1st coffee stamp + 10% off',
    popupSubtitle: 'Enjoy your first Click’airouan break with 1 stamp already unlocked on your pass.',
    popupCta: 'Unlock 10% off & 1st stamp',
    popupDismiss: 'Maybe later',
    developedBy: 'Crafted by',
  },

  ar: {
    navMenu: 'القائمة',
    navCart: 'السلة',
    fullMenu: 'القائمة الكاملة',
    backLabel: 'رجوع',
    closeLabel: 'إغلاق',
    searchLabel: 'بحث',
    searchPlaceholder: 'إسبريسو، ماتشا، فطور، سموثي...',
    languageLabel: 'اللغة',
    accountLabel: 'حسابي',
    signInShort: 'دخول',
    openDrawerLabel: 'فتح القائمة الجانبية',
    recentPreviewLabel: 'معاينة آخر طلب',

    table: 'طاولة',
    counter: 'الكاونتر',
    tableService: 'الخدمة على الطاولة',
    changeTable: 'تغيير الطاولة',
    selectTableTitle: 'اختر طاولتك',
    selectTableSubtitle: 'حدد موقعك لتصلك الخدمة بسرعة وإتقان',
    confirmTable: 'تأكيد',
    takeawayOrCounter: 'الاستلام من الكاونتر',

    openToAll: 'مفتوح للجميع',
    closed: 'مغلق',
    openingHoursTitle: 'أوقات العمل',
    todayLabel: 'اليوم',
    showFullWeek: 'عرض كامل الأسبوع',
    hideFullWeek: 'إخفاء الجدول',
    days: {
      mon: 'الإثنين',
      tue: 'الثلاثاء',
      wed: 'الأربعاء',
      thu: 'الخميس',
      fri: 'الجمعة',
      sat: 'السبت',
      sun: 'الأحد',
    },

    heroTagline: 'Café & Artisanat · Kairouan',
    orderNow: 'استكشف القائمة',
    quickFiltersTitle: 'الأقسام',
    featuredTitle: 'إبداعات Click’airouan',
    popularTitle: 'الأكثر طلباً',
    exploreCategories: 'تصفح حسب الرغبة',
    exploreMenuCta: 'عرض القائمة الكاملة',
    allCategories: 'الكل',
    availableCount: (n) => `${n} أصناف متوفرة`,

    loginTab: 'تسجيل الدخول',
    registerTab: 'إنشاء حساب',
    walletTitle: 'بطاقة الوفاء',
    wifiBtn: 'واي فاي',
    waiterBtn: 'نداء النادل',
    allMenuBtn: 'القائمة الكاملة',
    mapDirectionsBtn: 'الموقع على خرائط Google',
    callUsBtn: 'الاتصال بالمقهى',
    googleReviewTitle: 'رأيك يهمنا كثيراً',
    googleReviewSubtitle: 'شاركنا تقييمك لتجربة Click’airouan على Google',
    googleReviewCta: 'أضف تقييمك على Google',

    authTitle: 'نادي Click’airouan',
    authSubtitle: 'اجمع أختام القهوة واستمتع بعروض الأعضاء الحصرية.',
    authAccountTitle: 'مساحة العضو',
    authSignedInAs: 'تم الدخول بحساب',
    authOpenWallet: 'فتح بطاقة الوفاء',
    authLogout: 'تسجيل الخروج',
    authSwitchAccount: 'تبديل الحساب',
    authGoogleBtn: 'المتابعة عبر Google',
    authAppleBtn: 'المتابعة عبر Apple',
    authOrEmail: 'أو عبر البريد الإلكتروني',
    authFullName: 'الاسم الكامل',
    authFullNamePlaceholder: 'اسمك الكامل',
    authEmail: 'البريد الإلكتروني',
    authEmailPlaceholder: 'name@email.com',
    authPhoneOptional: 'رقم الهاتف (اختياري)',
    authBirthDate: 'تاريخ الميلاد',
    authBirthHint: 'لتخصيص هداياك الموسمية',
    authSubmitLogin: 'الدخول إلى بطاقتي',
    authSubmitRegister: 'إنشاء حساب عضو',
    authForgotPasswordBtn: 'نسيت كلمة المرور؟',
    authResetTitle: 'إعادة تعيين كلمة المرور',
    authResetSendCode: 'إرسال رمز التحقق عبر البريد',
    authResetCodePlaceholder: 'رمز من 6 أرقام',
    authResetNewPassPlaceholder: 'كلمة المرور الجديدة',
    authResetConfirmBtn: 'تأكيد كلمة المرور الجديدة',
    authValidationNameEmail: 'يرجى إدخال الاسم والبريد الإلكتروني.',
    authSignedInToast: (name) => `مرحباً ${name}! بطاقتك جاهزة.`,

    browseTitle: 'قائمة المقهى',
    filtersBtn: 'تصنيف',
    clearFilters: 'عرض الكل',
    sortAll: 'الكل',
    sortBestseller: 'الأكثر مبيعاً',
    sortNew: 'جديدنا',
    sortPriceAsc: 'الأقل سعراً',
    bestsellerBadge: 'الأكثر طلباً',
    newBadge: 'جديد',
    unavailableBadge: 'نفذت الكمية',
    emptyBrowseTitle: 'لا توجد نتائج مطابقة',
    emptyBrowseHint: 'جرّب كلمة بحث أخرى أو أعد ضبط الفلاتر.',
    itemSizeLabel: 'الحجم',
    itemSugarLabel: 'درجة السكر',
    sugarNone: 'بدون سكر',
    sugarLight: 'خفيف',
    sugarNormal: 'عادي',
    sugarExtra: 'حلو',
    itemExtrasLabel: 'إضافات',
    itemNoteLabel: 'ملاحظات التحضير',
    itemNotePlaceholder: 'مثال: حليب شوفان، ثلج قليل...',
    addToCartBtn: 'أضف إلى السلة',

    cartTitle: 'سلة الطلبات',
    cartEmptyTitle: 'سلتك فارغة حالياً',
    cartEmptySubtitle: 'اكتشف قهوتنا المختصة والفطور والحلويات المنزلية.',
    cartBrowseCta: 'تصفح القائمة',
    cartTableLabel: 'طريقة الاستلام',
    cartModeTable: 'الخدمة على الطاولة',
    cartModeCounter: 'الاستلام من الكاونتر',
    cartOrderNote: 'ملاحظة للباريستا',
    cartOrderNotePlaceholder: 'حساسية أو تقديم متزامن...',
    cartSubtotal: 'المجموع الفرعي',
    cartTotal: 'المجموع الإجمالي',
    cartItemsLabel: (n) => `${n} عنصر`,
    checkoutBtn: 'تأكيد الطلب',
    checkoutSending: 'جاري الإرسال...',

    receiptHeaderBadge: 'تم استلام الطلب',
    receiptSlideHint: 'اسحب الوصل للأسفل لفصله',
    receiptDetachedBadge: 'تم حفظ الوصل',
    receiptOrderNum: 'طلب رقم',
    receiptTableLabel: 'طاولة',
    receiptCounterLabel: 'الكاونتر',
    receiptTotalLabel: 'الإجمالي',
    receiptFollowBtn: 'متابعة الطلب',
    receiptDownloadBtn: 'طباعة / حفظ',
    receiptMenuBtn: 'القائمة',
    receiptItemsCount: (n) => `${n} عنصر`,

    trackingTitle: 'متابعة الطلب مباشرة',
    trackingSubtitle: 'فريق الباريستا يحضّر طلبك الآن بعناية.',
    trackingStepPending: 'تم استلام الطلب',
    trackingStepPendingDesc: 'وصل طلبك إلى فريق التحضير.',
    trackingStepPreparing: 'قيد التحضير',
    trackingStepPreparingDesc: 'جاري استخلاص القهوة والتقديم.',
    trackingStepServed: 'جاهز للتقديم',
    trackingStepServedDesc: 'بالصحة والراحة في Click’airouan.',
    trackingNewOrderBtn: 'طلب إضافي',
    trackingHomeBtn: 'العودة للرئيسية',

    wifiTitle: 'واي فاي مجاني',
    wifiSubtitle: 'اتصل بشبكة المقهى عالية السرعة',
    wifiRevealBtn: 'إظهار كلمة المرور',
    wifiHideBtn: 'إخفاء كلمة المرور',
    wifiCopyBtn: 'نسخ كلمة المرور',
    wifiCopiedBtn: 'تم النسخ',
    wifiNetworkLabel: 'اسم الشبكة',
    wifiPasswordLabel: 'كلمة المرور',

    waiterTitle: 'نداء النادل',
    waiterSubtitle: 'يصل تنبيهك فوراً إلى فريق الخدمة',
    waiterReasonBill: 'الحساب',
    waiterReasonWater: 'ماء / كؤوس',
    waiterReasonHelp: 'مساعدة',
    waiterReasonClean: 'تنظيف الطاولة',
    waiterNotePlaceholder: 'ملاحظة للنادل (اختياري)...',
    waiterSendBtn: 'إرسال النداء الآن',
    waiterSentTitle: 'تم إعلام الفريق!',
    waiterSentDesc: 'أحد أعضاء الفريق في طريقه إلى طاولتك.',
    waiterAlreadyPendingTitle: 'تم إرسال النداء مسبقاً',
    waiterAlreadyPendingDesc: 'تم تنبيه النادل لهذه الطاولة بالفعل. يمكنك إرسال نداء جديد فور استجابته.',
    waiterWaitingBadge: 'بانتظار استجابة النادل',
    waiterTableLockedHint: 'غيّر الطاولة من القائمة الرئيسية',

    walletHeaderSubtitle: 'بطاقة الوفاء والمزايا',
    walletMemberBadge: 'عضو Click’airouan',
    walletPointsLabel: 'نقطة',
    walletStampsLabel: 'أختام',
    walletVisitsLabel: 'زيارات',
    walletTapToCycle: 'اضغط على أي بطاقة لتقديمها للأمام',
    walletQrTitle: 'رمز العضوية QR',
    walletQrHint: 'أبرزه للنادل للختم',
    walletReplayQr: 'إعادة الحركة',
    walletAppleBtn: 'إضافة إلى Apple Wallet',
    walletGoogleBtn: 'إضافة إلى Google Wallet',
    walletNativeStatusTitle: 'محفظة الهاتف',
    walletPushTitle: 'التنبيهات والعروض',
    walletPushEnabled: 'الإشعارات مفعّلة (تعمل عند إغلاق التطبيق)',
    walletPushEnableBtn: 'تفعيل الإشعارات الفورية',
    walletPushClosedHint: 'تلقّ أختامك والدعوات الخاصة مباشرة على شاشة القفل.',
    walletProximityTitle: 'عروض القرب من المقهى',
    walletProximityHint: 'استلم رسالة بريد إلكتروني ودعوة تلقائية عند مرورك قرب المقهى.',
    walletProximityActive: 'تنبيهات القرب مفعّلة',
    walletProximityTriggered: 'أنت قريب من المقهى — تم إرسال دعوتك عبر البريد الإلكتروني!',
    walletProximityArmed: 'التنبيهات التلقائية جاهزة عند اقترابك من المقهى.',
    walletProximityDenied: 'يرجى السماح بتحديد الموقع في المتصفح لتفعيل عروض القرب.',
    walletNotificationsTitle: 'رسائل المقهى',
    walletNoNotifications: 'لا توجد إشعارات حالياً.',
    walletOffersTitle: 'مزايا النادي',
    walletConnectPromptTitle: 'اربط بطاقة عضويتك',
    walletConnectPromptSubtitle: 'سجل دخولك لفتح رمز QR الخاص بك ومتابعة أختامك.',
    walletConnectPromptBtn: 'دخول / إنشاء حساب',
    walletCardBirthdayTitle: 'مزايا النادي',
    walletCardBirthdaySub: 'دعوات موسمية وعروض حصرية',
    walletCardStreakTitle: 'سلسلة الحضور',
    walletCardStreakSub: 'كل زيارة ترفع مستوى مكافآتك',
    walletWeeklyGiftLabel: (gift) => `هدف 7/7: ${gift}`,
    walletWeeklyGiftUnlocked: (gift) => `اكتمل 7/7! هديتك جاهزة: ${gift}`,
    walletCardStampTitle: 'بطاقة 10 أختام',
    walletCardStampSub: 'مشروبك العاشر مجاناً عند الكاونتر',
    walletEditProfileBtn: 'حسابي',
    popupBadge: 'هدية الترحيب',
    popupTitle: 'ختمك الأول + خصم 10%',
    popupSubtitle: 'ابدأ تجربتك في Click’airouan بختم جاهز على بطاقتك من الزيارة الأولى.',
    popupCta: 'احصل على خصم 10% والختم الأول',
    popupDismiss: 'لاحقاً',
    developedBy: 'تم التطوير بواسطة',
  },
};

export function useT(lang: AppLang): Translations {
  return TRANSLATIONS[lang] || TRANSLATIONS.fr;
}

export function localizeCurrency(currency: string, lang: AppLang): string {
  if (lang === 'ar') {
    if (currency === 'DT' || currency === 'TND') return 'د.ت';
  }
  return currency || 'DT';
}

const CATEGORY_MAP: Record<string, Record<AppLang, string>> = {
  breakfast: { fr: 'Petit-Déjeuner', en: 'Breakfast', ar: 'فطور الصباح' },
  coffee: { fr: 'Cafés & Expressos', en: 'Coffee & Espresso', ar: 'القهوة والإسبريسو' },
  matcha: { fr: 'Matcha & Lattes', en: 'Matcha & Lattes', ar: 'ماتشا ولاتيه' },
  mocktails: { fr: 'Mocktails & Mojitos', en: 'Mocktails & Mojitos', ar: 'موكتيل وموهيتو' },
  smoothies: { fr: 'Smoothies Frais', en: 'Fresh Smoothies', ar: 'سموثي طازج' },
  pastry: { fr: 'Pâtisseries & Crêpes', en: 'Pastries & Crepes', ar: 'حلويات وكريب' },
  iced: { fr: 'Cafés Glacés', en: 'Iced Coffee', ar: 'قهوة مثلجة' },
  tea: { fr: 'Thés & Infusions', en: 'Teas & Infusions', ar: 'شاي وأعشاب' },
  snacks: { fr: 'Salés & Brunch', en: 'Savory & Brunch', ar: 'مملحات وبرانش' },
  juices: { fr: 'Jus Frais Pressés', en: 'Fresh Juices', ar: 'عصائر طازجة' },
  desserts: { fr: 'Desserts Maison', en: 'House Desserts', ar: 'تحلية منزلية' },
  drinks: { fr: 'Boissons Fraîches', en: 'Cold Drinks', ar: 'مشروبات باردة' },
};

export function localizeCategoryName(
  cat: { id: string; name: string },
  lang: AppLang
): string {
  if (lang === 'fr' || lang === 'ar') return cat.name;
  const idLower = (cat.id || '').toLowerCase();
  for (const key of Object.keys(CATEGORY_MAP)) {
    if (idLower.includes(key)) {
      return CATEGORY_MAP[key][lang];
    }
  }

  const lower = (cat.name || '').toLowerCase();
  if (lower.includes('petit') || lower.includes('déj') || lower.includes('breakfast') || lower.includes('brunch')) {
    return CATEGORY_MAP.breakfast[lang];
  }
  if (lower.includes('café glacé') || lower.includes('iced')) return CATEGORY_MAP.iced[lang];
  if (lower.includes('café') || lower.includes('espresso') || lower.includes('coffee')) {
    return CATEGORY_MAP.coffee[lang];
  }
  if (lower.includes('matcha')) return CATEGORY_MAP.matcha[lang];
  if (lower.includes('mocktail') || lower.includes('mojito')) return CATEGORY_MAP.mocktails[lang];
  if (lower.includes('smoothie') || lower.includes('frapp')) return CATEGORY_MAP.smoothies[lang];
  if (lower.includes('pâtiss') || lower.includes('crêpe') || lower.includes('gaufre') || lower.includes('pancake')) {
    return CATEGORY_MAP.pastry[lang];
  }
  if (lower.includes('thé') || lower.includes('infusion') || lower.includes('tea')) return CATEGORY_MAP.tea[lang];
  if (lower.includes('jus') || lower.includes('juice')) return CATEGORY_MAP.juices[lang];
  if (lower.includes('salé') || lower.includes('sandwich') || lower.includes('toast')) {
    return CATEGORY_MAP.snacks[lang];
  }
  if (lower.includes('dessert') || lower.includes('gâteau') || lower.includes('cake')) {
    return CATEGORY_MAP.desserts[lang];
  }
  return cat.name;
}

export function localizeStoreCopy(
  store: { heroTitle: string; heroSubtitle: string; tagline: string; hours: string; receiptGreeting: string; receiptFooterNote: string },
  lang: AppLang
) {
  if (lang === 'fr') return store;
  if (lang === 'en') {
    return {
      heroTitle:
        store.heroTitle === 'L’Art du Café Kairouanais' || !store.heroTitle
          ? 'The Art of Kairouan Coffee'
          : store.heroTitle,
      heroSubtitle:
        'Specialty espresso, matcha, artisan brunch & signature lounge.',
      tagline: 'Specialty Coffee & Lounge — Kairouan',
      hours: store.hours.replace('Ouvert', 'Open'),
      receiptGreeting: 'Thank you for visiting Click’airouan.',
      receiptFooterNote: 'Freshly crafted at your table. See you soon.',
    };
  }
  return {
    heroTitle: store.heroTitle,
    heroSubtitle: store.heroSubtitle,
    tagline: store.tagline,
    hours: store.hours,
    receiptGreeting: 'شكراً لزيارتكم Click’airouan.',
    receiptFooterNote: 'تم تحضير طلبكم طازجاً بكل عناية.',
  };
}

export function localizeItemSubtitle(item: { ingredient?: string; description?: string }, lang: AppLang): string {
  const raw = item.ingredient || item.description || '';
  if (lang === 'fr' || lang === 'ar' || !raw) return raw;
  return raw
    .replace(/Café/gi, 'Coffee')
    .replace(/Lait/gi, 'Milk')
    .replace(/Crème/gi, 'Cream')
    .replace(/Chocolat/gi, 'Chocolate')
    .replace(/Fraise/gi, 'Strawberry')
    .replace(/Citron/gi, 'Lemon')
    .replace(/Menthe/gi, 'Mint')
    .replace(/Glace/gi, 'Ice cream')
    .replace(/Miel/gi, 'Honey')
    .replace(/Vanille/gi, 'Vanilla');
}
