export interface StoreConfig {
  name: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  hours: string;
  phone: string;
  address: string;
  currency: string;
  tableCount: number;
  receiptGreeting: string;
  receiptFooterNote: string;
  logoUrl: string;
  iconUrl: string;
  adminPin?: string;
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
  createdAt: string;
}

export type AppView = 'home' | 'browse' | 'cart' | 'receipt' | 'admin';
