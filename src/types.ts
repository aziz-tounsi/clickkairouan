export interface WeeklyDayHour {
  key: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  open: string;
  close: string;
  closed?: boolean;
}

export interface StoreConfig {
  name: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  hours: string;
  weeklyHours?: WeeklyDayHour[];
  phone: string;
  address: string;
  currency: string;
  tableCount: number;
  receiptGreeting: string;
  receiptFooterNote: string;
  logoUrl: string;
  iconUrl: string;
  adminPin?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  email?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  developerName?: string;
  developerUrl?: string;
  latitude?: number;
  longitude?: number;
  proximityRadiusMeters?: number;
}

export interface LoyaltyOffer {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  pointsCost?: number;
}

export interface LoyaltyConfig {
  enabled: boolean;
  cardTitle: string;
  cardSubtitle: string;
  pointsPerDt: number;
  stampsRequired: number;
  minOrderForStamp?: number;
  rewardTitle: string;
  birthdayGiftTitle: string;
  weeklyGiftTitle?: string;
  birthdayWindowDays: number;
  frequentVisitsThreshold: number;
  welcomeBonusPoints: number;
  offers: LoyaltyOffer[];
}

export interface LoyaltyMember {
  id: string;
  name: string;
  email: string;
  phone?: string;
  birthday?: string;
  cardNumber: string;
  points: number;
  stamps: number;
  freeRewardsAvailable: number;
  weekCheckIns: boolean[];
  weekKey?: string;
  weekStreak: number;
  weekGiftAwardedKey?: string;
  welcomeCode?: string;
  totalVisits: number;
  favorites: string[];
  provider: 'email' | 'google' | 'apple';
  hasPassword?: boolean;
  avatarUrl?: string;
  notificationsEnabled: boolean;
  lastVisitAt: string;
  createdAt: string;
}

export interface LoyaltyNotification {
  id: string;
  memberId: string;
  type: 'birthday' | 'streak' | 'stamp' | 'offer' | 'system';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface WaiterCall {
  id: string;
  tableNumber: string;
  reason: string;
  note?: string;
  status: 'pending' | 'acknowledged' | 'resolved';
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  order: number;
  image: string;
  visible: boolean;
}

export interface ItemVariant {
  label: string;
  priceDelta: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  ingredient: string;
  price: number;
  image: string;
  order: number;
  available: boolean;
  isBestseller: boolean;
  isNew: boolean;
  rating: number;
  variants: ItemVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CartExtra {
  id: string;
  name: string;
  price: number;
}

export interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  image: string;
  basePrice: number;
  variantLabel?: string;
  variantDelta: number;
  sugarLevel?: string;
  extras: CartExtra[];
  note?: string;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: number;
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  items: CartItem[];
  note: string;
  subtotal: number;
  total: number;
  status: 'pending' | 'preparing' | 'served';
  memberId?: string;
  createdAt: string;
}

export type AppView =
  | 'home'
  | 'browse'
  | 'cart'
  | 'receipt'
  | 'tracking'
  | 'wallet'
  | 'auth'
  | 'admin';

export type AppLang = 'fr' | 'en' | 'ar';
