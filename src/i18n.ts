import type { AppLang } from './types';

export const TRANSLATIONS: Record<
  AppLang,
  {
    navMenu: string;
    navCart: string;
    table: string;
    counter: string;
    tableService: string;
    changeTable: string;
    exploreMenu: string;
    allMenuBtn: string;
    tonightPicks: string;
    viewAll: string;
    categories: string;
    universes: string;
    choices: string;
    popularTitle: string;
    fullMenu: string;
    discoverMenuPrefix: string;
    discoverMenuSuffix: string;
    bestseller: string;
    newBadge: string;
    searchPlaceholder: string;
    all: string;
    openingHoursTitle: string;
    openToAll: string;
    closed: string;
    days: Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', string>;
    walletTitle: string;
    loginTitle: string;
    signupTitle: string;
    loginTab: string;
    signupTab: string;
    continueApple: string;
    continueGoogle: string;
    orEmail: string;
    emailLabel: string;
    passwordLabel: string;
    nameLabel: string;
    birthdayLabel: string;
    phoneLabel: string;
    signInBtn: string;
    createAccountBtn: string;
    accountRequiredTitle: string;
    accountRequiredDesc: string;
    wifiBtn: string;
    waiterBtn: string;
    walletBtn: string;
    wifiTitle: string;
    wifiShow: string;
    wifiHide: string;
    wifiCopy: string;
    wifiCopied: string;
    waiterTitle: string;
    waiterSend: string;
    cartTitle: string;
    orderPlaced: string;
    trackShort: string;
    receiptShort: string;
    newShort: string;
    trackingPreparing: string;
    trackingPending: string;
    trackingReady: string;
    favoritesCount: string;
    favoritesSavedHint: string;
    signOut: string;
    developedBy: string;
  }
> = {
  fr: {
    navMenu: 'Menu',
    navCart: 'Panier',
    table: 'Table',
    counter: 'Comptoir',
    tableService: 'Service sur place',
    changeTable: 'Changer de table',
    exploreMenu: 'Explorer la carte',
    allMenuBtn: 'Toute la carte',
    tonightPicks: 'Sélection du moment',
    viewAll: 'Voir tout',
    categories: 'Catégories',
    universes: 'univers',
    choices: 'choix',
    popularTitle: 'Les plus demandés',
    fullMenu: 'La Carte Complète',
    discoverMenuPrefix: 'Découvrir les',
    discoverMenuSuffix: 'articles du menu',
    bestseller: 'Best-seller',
    newBadge: 'Nouveau',
    searchPlaceholder: 'Rechercher café, crêpe, smoothie...',
    all: 'Tous',
    openingHoursTitle: 'Horaires',
    openToAll: 'Ouvert à tous',
    closed: 'Fermé',
    days: {
      mon: 'Lun',
      tue: 'Mar',
      wed: 'Mer',
      thu: 'Jeu',
      fri: 'Ven',
      sat: 'Sam',
      sun: 'Dim',
    },
    walletTitle: 'Fidélité',
    loginTitle: 'Connexion',
    signupTitle: 'Créer un compte',
    loginTab: 'Connexion',
    signupTab: 'Inscription',
    continueApple: 'Continuer avec Apple',
    continueGoogle: 'Continuer avec Google',
    orEmail: 'ou avec votre e-mail',
    emailLabel: 'Adresse E-mail',
    passwordLabel: 'Mot de passe',
    nameLabel: 'Nom complet',
    birthdayLabel: 'Date de naissance',
    phoneLabel: 'Téléphone',
    signInBtn: 'Se connecter',
    createAccountBtn: 'Créer mon compte',
    accountRequiredTitle: 'Espace Membre Click’airouan',
    accountRequiredDesc:
      'Connectez-vous pour synchroniser vos favoris, cumuler vos tampons et recevoir vos alertes.',
    wifiBtn: 'Wi-Fi du café',
    waiterBtn: 'Appeler un serveur',
    walletBtn: 'Carte Fidélité',
    wifiTitle: 'Wi-Fi Haut Débit',
    wifiShow: 'Afficher',
    wifiHide: 'Masquer',
    wifiCopy: 'Copier le code',
    wifiCopied: 'Copié',
    waiterTitle: 'Appeler un serveur',
    waiterSend: 'Appeler maintenant',
    cartTitle: 'Mon Panier',
    orderPlaced: 'Order placed',
    trackShort: 'Suivre',
    receiptShort: 'Reçu',
    newShort: 'Nouveau',
    trackingPreparing: 'Préparation en cours',
    trackingPending: 'Reçue au comptoir',
    trackingReady: 'Prête & Servie',
    favoritesCount: 'favoris',
    favoritesSavedHint: 'Vos coups de cœur sont enregistrés sur votre compte.',
    signOut: 'Déconnexion',
    developedBy: 'Conçu & développé par',
  },
  en: {
    navMenu: 'Menu',
    navCart: 'Cart',
    table: 'Table',
    counter: 'Counter',
    tableService: 'Dine-in service',
    changeTable: 'Switch table',
    exploreMenu: 'Explore menu',
    allMenuBtn: 'Full menu',
    tonightPicks: 'Featured picks',
    viewAll: 'View all',
    categories: 'Categories',
    universes: 'sections',
    choices: 'items',
    popularTitle: 'Most popular',
    fullMenu: 'Full Menu',
    discoverMenuPrefix: 'Explore all',
    discoverMenuSuffix: 'menu items',
    bestseller: 'Best-seller',
    newBadge: 'New',
    searchPlaceholder: 'Search coffee, crepe, smoothie...',
    all: 'All',
    openingHoursTitle: 'Opening Hours',
    openToAll: 'Open to all',
    closed: 'Closed',
    days: {
      mon: 'Mon',
      tue: 'Tue',
      wed: 'Wed',
      thu: 'Thu',
      fri: 'Fri',
      sat: 'Sat',
      sun: 'Sun',
    },
    walletTitle: 'Loyalty',
    loginTitle: 'Sign In',
    signupTitle: 'Create Account',
    loginTab: 'Sign In',
    signupTab: 'Sign Up',
    continueApple: 'Continue with Apple',
    continueGoogle: 'Continue with Google',
    orEmail: 'or continue with email',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    nameLabel: 'Full Name',
    birthdayLabel: 'Date of Birth',
    phoneLabel: 'Phone Number',
    signInBtn: 'Sign In',
    createAccountBtn: 'Create Account',
    accountRequiredTitle: 'Click’airouan Member Club',
    accountRequiredDesc:
      'Sign in to save your favorites, earn digital stamps on every order, and unlock birthday rewards.',
    wifiBtn: 'Café Wi-Fi',
    waiterBtn: 'Call a Waiter',
    walletBtn: 'Loyalty Wallet',
    wifiTitle: 'High-Speed Wi-Fi',
    wifiShow: 'Reveal',
    wifiHide: 'Hide',
    wifiCopy: 'Copy Code',
    wifiCopied: 'Copied',
    waiterTitle: 'Call a Waiter',
    waiterSend: 'Send Alert Now',
    cartTitle: 'My Cart',
    orderPlaced: 'Order placed',
    trackShort: 'Track',
    receiptShort: 'Receipt',
    newShort: 'New',
    trackingPreparing: 'Preparing now',
    trackingPending: 'Order received',
    trackingReady: 'Ready & Served',
    favoritesCount: 'favorites',
    favoritesSavedHint: 'Saved favorites sync automatically with your account.',
    signOut: 'Sign Out',
    developedBy: 'Crafted by',
  },
  ar: {
    navMenu: 'القائمة',
    navCart: 'السلة',
    table: 'طاولة',
    counter: 'الكاشير',
    tableService: 'خدمة على الطاولة',
    changeTable: 'تغيير الطاولة',
    exploreMenu: 'تصفح القائمة',
    allMenuBtn: 'كل القائمة',
    tonightPicks: 'اختيارات اليوم',
    viewAll: 'عرض الكل',
    categories: 'الأقسام',
    universes: 'أقسام',
    choices: 'أصناف',
    popularTitle: 'الأكثر طلباً',
    fullMenu: 'القائمة الكاملة',
    discoverMenuPrefix: 'اكتشف جميع',
    discoverMenuSuffix: 'أصناف القائمة',
    bestseller: 'الأكثر مبيعاً',
    newBadge: 'جديد',
    searchPlaceholder: 'ابحث عن قهوة، كريب، سموذي...',
    all: 'الكل',
    openingHoursTitle: 'أوقات العمل',
    openToAll: 'مفتوح للجميع',
    closed: 'مغلق',
    days: {
      mon: 'الإثنين',
      tue: 'الثلاثاء',
      wed: 'الأربعاء',
      thu: 'الخميس',
      fri: 'الجمعة',
      sat: 'السبت',
      sun: 'الأحد',
    },
    walletTitle: 'بطاقة الوفاء',
    loginTitle: 'تسجيل الدخول',
    signupTitle: 'إنشاء حساب',
    loginTab: 'دخول',
    signupTab: 'حساب جديد',
    continueApple: 'المتابعة عبر Apple',
    continueGoogle: 'المتابعة عبر Google',
    orEmail: 'أو عبر البريد الإلكتروني',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    nameLabel: 'الاسم الكامل',
    birthdayLabel: 'تاريخ الميلاد',
    phoneLabel: 'رقم الهاتف',
    signInBtn: 'تسجيل الدخول',
    createAccountBtn: 'إنشاء الحساب',
    accountRequiredTitle: 'نادي كليك القيروان',
    accountRequiredDesc:
      'سجل دخولك لحفظ أطباقك المفضلة وجمع الأختام والحصول على هدايا عيد الميلاد.',
    wifiBtn: 'واي فاي المقهى',
    waiterBtn: 'نداء النادل',
    walletBtn: 'بطاقة الوفاء',
    wifiTitle: 'شبكة الواي فاي المجانية',
    wifiShow: 'إظهار',
    wifiHide: 'إخفاء',
    wifiCopy: 'نسخ الرمز',
    wifiCopied: 'تم النسخ',
    waiterTitle: 'نداء النادل',
    waiterSend: 'إرسال الطلب الآن',
    cartTitle: 'سلة الطلبات',
    orderPlaced: 'تم إرسال الطلب',
    trackShort: 'تتبع',
    receiptShort: 'الفاتورة',
    newShort: 'طلب جديد',
    trackingPreparing: 'جاري التحضير',
    trackingPending: 'تم استلام الطلب',
    trackingReady: 'جاهز للتقديم',
    favoritesCount: 'المفضلة',
    favoritesSavedHint: 'يتم حفظ مفضلاتك تلقائياً في حسابك.',
    signOut: 'تسجيل الخروج',
    developedBy: 'تصميم وتطوير',
  },
};

export function useT(lang: AppLang) {
  return TRANSLATIONS[lang] || TRANSLATIONS.fr;
}
