import initialMenuData from '../data/initialMenu.json';
import type { Category, MenuItem, OrderRecord, StoreConfig } from '../types';

const LS_MENU_KEY = 'clickairouan_menu_db_v1';
const LS_ORDERS_KEY = 'clickairouan_orders_v1';
const LS_DIRTY_KEY = 'clickairouan_menu_dirty_v1';

export interface MenuPayload {
  store: StoreConfig;
  categories: Category[];
  items: MenuItem[];
}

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
}): Promise<OrderRecord> {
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
    createdAt: new Date().toISOString(),
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (isJsonResponse(res)) {
      const saved = (await res.json()) as OrderRecord;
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
      };
    }
  } catch {
    // ignore
  }
  return seed;
}
