import initialMenuData from '../data/initialMenu.json';
import type {
  Category,
  LoyaltyConfig,
  LoyaltyMember,
  LoyaltyNotification,
  MenuItem,
  OrderRecord,
  StoreConfig,
  WaiterCall,
} from '../types';

const LS_MENU_KEY = 'clickairouan_menu_db_v1';
const LS_ORDERS_KEY = 'clickairouan_orders_v1';
const LS_DIRTY_KEY = 'clickairouan_menu_dirty_v1';
const LS_LOYALTY_MEMBER_KEY = 'clickairouan_loyalty_member_v1';
const LS_WAITER_CALLS_KEY = 'clickairouan_waiter_calls_v1';

export interface MenuPayload {
  store: StoreConfig;
  categories: Category[];
  items: MenuItem[];
  loyaltyConfig?: LoyaltyConfig;
}

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
  enabled: true,
  cardTitle: 'Click’airouan Club',
  cardSubtitle: 'CAFÉ & ARTISANAT · KAIROUAN',
  pointsPerDt: 10,
  stampsRequired: 10,
  rewardTitle: '1 Boisson Barista Offerte',
  birthdayGiftTitle: 'Crêpe ou Latte Offert pour votre Anniversaire',
  birthdayWindowDays: 7,
  frequentVisitsThreshold: 3,
  welcomeBonusPoints: 50,
  offers: [
    {
      id: 'off_welcome',
      title: 'Bienvenue au Club',
      subtitle: '+50 pts offerts dès l’inscription + 1er tampon',
      badge: 'NOUVEAU',
      pointsCost: 0,
    },
    {
      id: 'off_coffee',
      title: '1 Café ou Jus Frais Offert',
      subtitle: 'Dès 10 tampons collectés au comptoir ou sur table',
      badge: '10 TAMPONS',
      pointsCost: 300,
    },
    {
      id: 'off_birthday',
      title: 'Cadeau Anniversaire VIP',
      subtitle: 'Offert la semaine de votre anniversaire sur présentation du QR',
      badge: 'ANNIVERSAIRE',
      pointsCost: 0,
    },
  ],
};

function getLocalMenu(): MenuPayload | null {
  try {
    const raw = localStorage.getItem(LS_MENU_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return null;
}

function getSeedMenu(): MenuPayload {
  return {
    store: initialMenuData.store as StoreConfig,
    categories: initialMenuData.categories as Category[],
    items: initialMenuData.items as MenuItem[],
    loyaltyConfig: DEFAULT_LOYALTY_CONFIG,
  };
}

function setLocalMenu(data: MenuPayload, markDirty = false) {
  try {
    localStorage.setItem(LS_MENU_KEY, JSON.stringify(data));
    if (markDirty) localStorage.setItem(LS_DIRTY_KEY, '1');
  } catch {
    // ignore quota errors
  }
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return res.ok && ct.includes('application/json');
}

export async function fetchMenu(): Promise<MenuPayload> {
  const local = getLocalMenu();
  const isDirty = (() => {
    try {
      return localStorage.getItem(LS_DIRTY_KEY) === '1';
    } catch {
      return false;
    }
  })();

  try {
    const res = await fetch('/api/menu', { cache: 'no-store' });
    if (isJsonResponse(res)) {
      const storageMode = res.headers.get('x-storage-mode') || 'persistent';
      const data = (await res.json()) as MenuPayload;
      if (storageMode === 'ephemeral' && isDirty && local) {
        return local;
      }
      setLocalMenu(data, false);
      return data;
    }
  } catch {
    // fallback to local cache
  }
  return local || getSeedMenu();
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (res.status === 401) return false;
    if (isJsonResponse(res)) {
      const data = await res.json();
      return Boolean(data?.ok);
    }
  } catch {
    // fallback
  }
  const local = getLocalMenu() || getSeedMenu();
  return pin.trim() === String(local.store.adminPin || '1234').trim();
}

export async function updateStoreConfig(patch: Partial<StoreConfig>): Promise<StoreConfig> {
  const local = getLocalMenu() || getSeedMenu();
  const nextStore = { ...local.store, ...patch };
  setLocalMenu({ ...local, store: nextStore }, true);
  try {
    const res = await fetch('/api/store', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (isJsonResponse(res)) return (await res.json()) as StoreConfig;
  } catch {
    // offline fallback already saved locally
  }
  return nextStore;
}

export async function createMenuItem(item: Partial<MenuItem>): Promise<MenuItem> {
  const local = getLocalMenu() || getSeedMenu();
  const maxOrder = local.items.reduce((m, it) => Math.max(m, it.order || 0), 0);
  const optimistic: MenuItem = {
    id: item.id || `item_${Date.now()}`,
    categoryId: String(item.categoryId || local.categories[0]?.id || ''),
    name: String(item.name || 'Nouvel article').trim(),
    description: String(item.description || '').trim(),
    ingredient: String(item.ingredient || '').trim(),
    price: Number(item.price) || 0,
    image: item.image || '',
    order: item.order ?? maxOrder + 1,
    available: item.available !== false,
    isBestseller: Boolean(item.isBestseller),
    isNew: Boolean(item.isNew),
    rating: Number(item.rating) || 4.8,
    variants: Array.isArray(item.variants) ? item.variants : [],
  };
  try {
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(optimistic),
    });
    if (isJsonResponse(res)) {
      const saved = (await res.json()) as MenuItem;
      setLocalMenu({ ...local, items: [...local.items, saved] }, true);
      return saved;
    }
  } catch {
    // fallback
  }
  setLocalMenu({ ...local, items: [...local.items, optimistic] }, true);
  return optimistic;
}

export async function updateMenuItem(id: string, patch: Partial<MenuItem>): Promise<MenuItem> {
  const local = getLocalMenu() || getSeedMenu();
  const updatedItems = local.items.map((it) => (it.id === id ? { ...it, ...patch } : it));
  setLocalMenu({ ...local, items: updatedItems }, true);
  try {
    const res = await fetch(`/api/items/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (isJsonResponse(res)) return (await res.json()) as MenuItem;
  } catch {
    // fallback
  }
  return updatedItems.find((it) => it.id === id)!;
}

export async function deleteMenuItem(id: string): Promise<void> {
  const local = getLocalMenu() || getSeedMenu();
  setLocalMenu({ ...local, items: local.items.filter((it) => it.id !== id) }, true);
  try {
    await fetch(`/api/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore
  }
}

export async function reorderMenuItems(orderedIds: string[]): Promise<void> {
  const local = getLocalMenu() || getSeedMenu();
  const map = new Map(orderedIds.map((id, i) => [id, i + 1]));
  const next = local.items
    .map((it) => ({ ...it, order: map.get(it.id) ?? it.order }))
    .sort((a, b) => a.order - b.order);
  setLocalMenu({ ...local, items: next }, true);
  try {
    await fetch('/api/items/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds }),
    });
  } catch {
    // ignore
  }
}

export async function createCategory(cat: Partial<Category>): Promise<Category> {
  const local = getLocalMenu() || getSeedMenu();
  const maxOrder = local.categories.reduce((m, c) => Math.max(m, c.order || 0), 0);
  const optimistic: Category = {
    id: cat.id || `cat_${Date.now()}`,
    name: String(cat.name || 'Nouvelle catégorie').trim(),
    order: cat.order ?? maxOrder + 1,
    image: cat.image || '',
    visible: cat.visible !== false,
  };
  try {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(optimistic),
    });
    if (isJsonResponse(res)) {
      const saved = (await res.json()) as Category;
      setLocalMenu({ ...local, categories: [...local.categories, saved] }, true);
      return saved;
    }
  } catch {
    // fallback
  }
  setLocalMenu({ ...local, categories: [...local.categories, optimistic] }, true);
  return optimistic;
}

export async function updateCategory(id: string, patch: Partial<Category>): Promise<Category> {
  const local = getLocalMenu() || getSeedMenu();
  const nextCats = local.categories.map((c) => (c.id === id ? { ...c, ...patch } : c));
  setLocalMenu({ ...local, categories: nextCats }, true);
  try {
    const res = await fetch(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (isJsonResponse(res)) return (await res.json()) as Category;
  } catch {
    // fallback
  }
  return nextCats.find((c) => c.id === id)!;
}

export async function deleteCategory(id: string): Promise<void> {
  const local = getLocalMenu() || getSeedMenu();
  setLocalMenu({ ...local, categories: local.categories.filter((c) => c.id !== id) }, true);
  try {
    await fetch(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore
  }
}

export async function reorderCategories(orderedIds: string[]): Promise<void> {
  const local = getLocalMenu() || getSeedMenu();
  const map = new Map(orderedIds.map((id, i) => [id, i + 1]));
  const next = local.categories
    .map((c) => ({ ...c, order: map.get(c.id) ?? c.order }))
    .sort((a, b) => a.order - b.order);
  setLocalMenu({ ...local, categories: next }, true);
  try {
    await fetch('/api/categories/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds }),
    });
  } catch {
    // ignore
  }
}

export async function uploadImageDataUrl(dataUrl: string, filename: string): Promise<string> {
  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, filename }),
    });
    if (isJsonResponse(res)) {
      const json = await res.json();
      if (json.url) return json.url;
    }
  } catch {
    // fallback to dataUrl if offline
  }
  return dataUrl;
}

export async function submitOrder(payload: {
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  items: OrderRecord['items'];
  note: string;
  subtotal: number;
  total: number;
  memberId?: string;
}): Promise<
  OrderRecord & {
    loyaltyAwarded?: { pointsEarned: number; unlockedReward: boolean; member: LoyaltyMember } | null;
  }
> {
  let localOrders: OrderRecord[] = [];
  try {
    localOrders = JSON.parse(localStorage.getItem(LS_ORDERS_KEY) || '[]');
  } catch {
    localOrders = [];
  }
  const fallbackOrder: OrderRecord = {
    id: `ord_${Date.now()}`,
    orderNumber: 434 + localOrders.length,
    tableNumber: payload.tableNumber,
    serviceMode: payload.serviceMode,
    items: payload.items,
    note: payload.note,
    subtotal: payload.subtotal,
    total: payload.total,
    status: 'pending',
    memberId: payload.memberId,
    createdAt: new Date().toISOString(),
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (isJsonResponse(res)) {
      const saved = await res.json();
      localStorage.setItem(LS_ORDERS_KEY, JSON.stringify([saved, ...localOrders].slice(0, 50)));
      return saved;
    }
  } catch {
    // offline fallback
  }

  try {
    localStorage.setItem(LS_ORDERS_KEY, JSON.stringify([fallbackOrder, ...localOrders].slice(0, 50)));
  } catch {
    // ignore
  }
  return fallbackOrder;
}

export async function fetchOrders(): Promise<OrderRecord[]> {
  let localOrders: OrderRecord[] = [];
  try {
    localOrders = JSON.parse(localStorage.getItem(LS_ORDERS_KEY) || '[]');
  } catch {
    localOrders = [];
  }
  try {
    const res = await fetch('/api/orders', { cache: 'no-store' });
    if (isJsonResponse(res)) {
      const storageMode = res.headers.get('x-storage-mode') || 'persistent';
      const remote = (await res.json()) as OrderRecord[];
      if (storageMode === 'ephemeral' && remote.length === 0 && localOrders.length > 0) {
        return localOrders;
      }
      return remote;
    }
  } catch {
    // fallback
  }
  return localOrders;
}

export async function fetchOrderById(id: string): Promise<OrderRecord | null> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (isJsonResponse(res)) {
      return (await res.json()) as OrderRecord;
    }
  } catch {
    // fallback
  }
  try {
    const localOrders: OrderRecord[] = JSON.parse(localStorage.getItem(LS_ORDERS_KEY) || '[]');
    return localOrders.find((o) => o.id === id) || null;
  } catch {
    return null;
  }
}

export async function updateOrderStatus(id: string, status: OrderRecord['status']): Promise<void> {
  try {
    const localOrders: OrderRecord[] = JSON.parse(localStorage.getItem(LS_ORDERS_KEY) || '[]');
    localStorage.setItem(
      LS_ORDERS_KEY,
      JSON.stringify(localOrders.map((o) => (o.id === id ? { ...o, status } : o)))
    );
  } catch {
    // ignore
  }
  try {
    await fetch(`/api/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  } catch {
    // ignore
  }
}

// --- Waiter Calls ---
export async function createWaiterCall(payload: {
  tableNumber: string;
  reason: string;
  note?: string;
}): Promise<WaiterCall> {
  const fallback: WaiterCall = {
    id: `wc_${Date.now()}`,
    tableNumber: payload.tableNumber,
    reason: payload.reason,
    note: payload.note || '',
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  try {
    const res = await fetch('/api/waiter-calls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (isJsonResponse(res)) return (await res.json()) as WaiterCall;
  } catch {
    // fallback
  }
  try {
    const prev: WaiterCall[] = JSON.parse(localStorage.getItem(LS_WAITER_CALLS_KEY) || '[]');
    localStorage.setItem(LS_WAITER_CALLS_KEY, JSON.stringify([fallback, ...prev].slice(0, 50)));
  } catch {
    // ignore
  }
  return fallback;
}

export async function fetchWaiterCalls(): Promise<WaiterCall[]> {
  try {
    const res = await fetch('/api/waiter-calls', { cache: 'no-store' });
    if (isJsonResponse(res)) return (await res.json()) as WaiterCall[];
  } catch {
    // fallback
  }
  try {
    return JSON.parse(localStorage.getItem(LS_WAITER_CALLS_KEY) || '[]');
  } catch {
    return [];
  }
}

export async function updateWaiterCallStatus(
  id: string,
  status: WaiterCall['status']
): Promise<void> {
  try {
    await fetch(`/api/waiter-calls/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  } catch {
    // ignore
  }
}

export async function deleteWaiterCall(id: string): Promise<void> {
  try {
    await fetch(`/api/waiter-calls/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore
  }
}

// --- Loyalty & Smart Wallet ---
export interface LoyaltyBirthdayStatus {
  hasBirthday: boolean;
  daysUntil: number | null;
  isBirthdayToday: boolean;
  isBirthdayNear: boolean;
}

export interface LoyaltySessionPayload {
  member: LoyaltyMember;
  loyaltyConfig: LoyaltyConfig;
  notifications: LoyaltyNotification[];
  birthdayStatus: LoyaltyBirthdayStatus;
  isNew?: boolean;
}

export function loadSavedLoyaltyMember(): LoyaltyMember | null {
  try {
    const raw = localStorage.getItem(LS_LOYALTY_MEMBER_KEY);
    if (raw) return JSON.parse(raw) as LoyaltyMember;
  } catch {
    // ignore
  }
  return null;
}

export function saveLocalLoyaltyMember(member: LoyaltyMember | null) {
  try {
    if (!member) {
      localStorage.removeItem(LS_LOYALTY_MEMBER_KEY);
    } else {
      localStorage.setItem(LS_LOYALTY_MEMBER_KEY, JSON.stringify(member));
    }
  } catch {
    // ignore
  }
}

export async function authenticateLoyaltyMember(payload: {
  mode?: 'login' | 'signup' | 'oauth';
  email?: string;
  password?: string;
  name?: string;
  birthday?: string;
  phone?: string;
  provider?: 'email' | 'google' | 'apple';
  avatarUrl?: string;
  googleCredential?: string;
  googleAccessToken?: string;
  appleIdentityToken?: string;
  appleUser?: { name?: { firstName?: string; lastName?: string } };
  localFavorites?: string[];
}): Promise<LoyaltySessionPayload> {
  const res = await fetch('/api/loyalty/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const ct = res.headers.get('content-type') || '';
  if (!res.ok) {
    if (ct.includes('application/json')) {
      const err = await res.json();
      throw new Error(err?.error || 'Erreur de connexion.');
    }
    throw new Error('Impossible de connecter votre compte pour le moment.');
  }
  const data = (await res.json()) as LoyaltySessionPayload;
  saveLocalLoyaltyMember(data.member);
  return data;
}

export async function fetchLoyaltyMember(id: string): Promise<LoyaltySessionPayload | null> {
  try {
    const res = await fetch(`/api/loyalty/member/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (isJsonResponse(res)) {
      const data = (await res.json()) as LoyaltySessionPayload;
      saveLocalLoyaltyMember(data.member);
      return data;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function updateLoyaltyMember(
  id: string,
  patch: Partial<
    Pick<LoyaltyMember, 'name' | 'birthday' | 'phone' | 'notificationsEnabled' | 'favorites'>
  > & {
    markNotificationsRead?: boolean;
  }
): Promise<LoyaltySessionPayload | null> {
  try {
    const res = await fetch(`/api/loyalty/member/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (isJsonResponse(res)) {
      const data = (await res.json()) as LoyaltySessionPayload;
      saveLocalLoyaltyMember(data.member);
      return data;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function subscribeWebPush(target: string): Promise<{
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  vapidConfigured: boolean;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { supported: false, permission: 'unsupported', vapidConfigured: false };
  }
  const permission =
    Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') {
    return { supported: true, permission, vapidConfigured: false };
  }
  try {
    const keyRes = await fetch('/api/push/vapid-public-key');
    const keyData = await keyRes.json();
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.register('/sw.js');
      if (keyData?.configured && keyData.publicKey && 'PushManager' in window) {
        const padding = '='.repeat((4 - (keyData.publicKey.length % 4)) % 4);
        const base64 = (keyData.publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = atob(base64);
        const appServerKey = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; i++) appServerKey[i] = rawData.charCodeAt(i);
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target, subscription: sub }),
        });
        return { supported: true, permission, vapidConfigured: true };
      }
    }
    return { supported: true, permission, vapidConfigured: Boolean(keyData?.configured) };
  } catch {
    return { supported: true, permission, vapidConfigured: false };
  }
}

export async function fetchLoyaltyAdminData(): Promise<{
  loyaltyConfig: LoyaltyConfig;
  members: LoyaltyMember[];
  notifications: LoyaltyNotification[];
  segments?: { engagedCount: number; coldCount: number; nearRewardCount: number; vipCount: number };
  emailStatus?: { configured: boolean; provider: string };
  pushSubscriberCount?: number;
}> {
  const res = await fetch('/api/loyalty/admin', { cache: 'no-store' });
  if (isJsonResponse(res)) {
    return (await res.json()) as {
      loyaltyConfig: LoyaltyConfig;
      members: LoyaltyMember[];
      notifications: LoyaltyNotification[];
      segments?: { engagedCount: number; coldCount: number; nearRewardCount: number; vipCount: number };
      emailStatus?: { configured: boolean; provider: string };
      pushSubscriberCount?: number;
    };
  }
  return { loyaltyConfig: DEFAULT_LOYALTY_CONFIG, members: [], notifications: [] };
}

export async function updateLoyaltyConfig(patch: Partial<LoyaltyConfig>): Promise<LoyaltyConfig> {
  const res = await fetch('/api/loyalty/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (isJsonResponse(res)) return (await res.json()) as LoyaltyConfig;
  return { ...DEFAULT_LOYALTY_CONFIG, ...patch };
}

export async function awardLoyaltyStamp(payload: {
  memberId: string;
  addStamps?: number;
  addPoints?: number;
  redeemFreeReward?: boolean;
  reason?: string;
}): Promise<{ member: LoyaltyMember; unlockedReward: boolean }> {
  const res = await fetch('/api/loyalty/stamp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!isJsonResponse(res)) {
    throw new Error('Stamp update failed');
  }
  return (await res.json()) as { member: LoyaltyMember; unlockedReward: boolean };
}

export async function sendLoyaltyNotification(payload: {
  memberId: string;
  type: LoyaltyNotification['type'];
  title: string;
  message: string;
  sendEmail?: boolean;
}): Promise<{
  notification: LoyaltyNotification;
  targetedCount?: number;
  pushSentCount?: number;
  emailSentCount?: number;
}> {
  const res = await fetch('/api/loyalty/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!isJsonResponse(res)) {
    throw new Error('Notification dispatch failed');
  }
  return (await res.json()) as {
    notification: LoyaltyNotification;
    targetedCount?: number;
    pushSentCount?: number;
    emailSentCount?: number;
  };
}

export async function runRetentionCampaigns(force = true): Promise<{
  ok: boolean;
  processed: number;
  notificationsCreated: number;
  pushSent: number;
  emailsSent: number;
}> {
  const res = await fetch('/api/loyalty/campaigns/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ force }),
  });
  if (!isJsonResponse(res)) {
    throw new Error('Retention campaign failed');
  }
  return (await res.json()) as {
    ok: boolean;
    processed: number;
    notificationsCreated: number;
    pushSent: number;
    emailsSent: number;
  };
}

export async function requestNativeWalletPass(
  platform: 'apple' | 'google',
  memberId: string
): Promise<{
  platform: 'apple' | 'google';
  configured: boolean;
  saveUrl?: string | null;
  passUrl?: string | null;
  memberId: string;
  cardNumber: string;
  qrData: string;
  hint: string;
}> {
  const res = await fetch(`/api/wallet/${platform}/${encodeURIComponent(memberId)}`);
  if (isJsonResponse(res)) {
    return (await res.json()) as {
      platform: 'apple' | 'google';
      configured: boolean;
      saveUrl?: string | null;
      passUrl?: string | null;
      memberId: string;
      cardNumber: string;
      qrData: string;
      hint: string;
    };
  }
  return {
    platform,
    configured: false,
    saveUrl: null,
    passUrl: null,
    memberId,
    cardNumber: '',
    qrData: `CLICKAIROUAN:${memberId}`,
    hint: 'Configuration Wallet requise côté serveur.',
  };
}

export async function resetMenuToDefault(): Promise<MenuPayload> {
  const seed = getSeedMenu();
  setLocalMenu(seed, false);
  try {
    localStorage.removeItem(LS_DIRTY_KEY);
  } catch {
    // ignore
  }
  try {
    const res = await fetch('/api/reset', { method: 'POST' });
    if (isJsonResponse(res)) {
      const data = await res.json();
      return {
        store: data.store,
        categories: data.categories,
        items: data.items,
        loyaltyConfig: data.loyaltyConfig,
      };
    }
  } catch {
    // ignore
  }
  return seed;
}

