import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import initialMenuData from './data/initialMenu.json';
import type {
  AppView,
  CartExtra,
  CartItem,
  Category,
  MenuItem,
  OrderRecord,
  StoreConfig,
} from './types';
import * as api from './services/menuApi';
import { SPRING_BOUNCY } from './components/Bouncy';
import { HomeView } from './components/HomeView';
import { BrowseView } from './components/BrowseView';
import { FloatingDock } from './components/FloatingDock';
import { ItemDetailSheet } from './components/ItemDetailSheet';
import { CartView } from './components/CartView';
import { ReceiptScreen } from './components/ReceiptScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { SideDrawer, TablePickerModal } from './components/SideDrawer';

const LS_CART_KEY = 'clickairouan_cart_v1';
const LS_FAVS_KEY = 'clickairouan_favs_v1';
const LS_TABLE_KEY = 'clickairouan_table_v1';

function readInitialView(): AppView {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path.endsWith('/admin') || hash.includes('admin')) return 'admin';
  return 'home';
}

function readInitialTable(): string {
  const params = new URLSearchParams(window.location.search);
  const t = params.get('table');
  if (t && /^\d+$/.test(t)) return t.padStart(2, '0');
  try {
    return localStorage.getItem(LS_TABLE_KEY) || '04';
  } catch {
    return '04';
  }
}

export function App() {
  const [store, setStore] = useState<StoreConfig>(initialMenuData.store as StoreConfig);
  const [categories, setCategories] = useState<Category[]>(
    initialMenuData.categories as Category[]
  );
  const [items, setItems] = useState<MenuItem[]>(initialMenuData.items as MenuItem[]);

  const [view, setView] = useState<AppView>(readInitialView);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('ALL');
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);

  const [tableNumber, setTableNumber] = useState<string>(readInitialTable);
  const [serviceMode, setServiceMode] = useState<'table' | 'counter'>('table');
  const [orderNote, setOrderNote] = useState('');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(LS_CART_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(LS_FAVS_KEY) || '[]'));
    } catch {
      return new Set();
    }
  });

  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [lastAddedItem, setLastAddedItem] = useState<MenuItem | null>(null);
  const [latestOrder, setLatestOrder] = useState<OrderRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const refreshMenu = useCallback(async () => {
    const data = await api.fetchMenu();
    setStore(data.store);
    setCategories(data.categories);
    setItems(data.items);
  }, []);

  useEffect(() => {
    refreshMenu();
  }, [refreshMenu]);

  useEffect(() => {
    const onHashOrPop = () => {
      const next = readInitialView();
      setView(next);
    };
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LS_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_FAVS_KEY, JSON.stringify(Array.from(favorites)));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_TABLE_KEY, tableNumber);
    } catch {
      // ignore
    }
  }, [tableNumber]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  const extraItems = useMemo(() => {
    const extraCat = categories.find((c) => c.name.trim().toLowerCase() === 'extra');
    if (!extraCat) return [];
    return items.filter((i) => i.categoryId === extraCat.id && i.available);
  }, [categories, items]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addToCart = (payload: {
    item: MenuItem;
    quantity: number;
    variantLabel?: string;
    variantDelta: number;
    sugarLevel?: string;
    extras: CartExtra[];
    note?: string;
  }) => {
    const extrasKey = payload.extras
      .map((e) => e.id)
      .sort()
      .join(',');
    const cartKey = [
      payload.item.id,
      payload.variantLabel || '',
      payload.sugarLevel || '',
      extrasKey,
      payload.note || '',
    ].join('|');

    setCart((prev) => {
      const existingIdx = prev.findIndex((c) => c.cartKey === cartKey);
      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + payload.quantity,
        };
        return next;
      }
      return [
        ...prev,
        {
          cartKey,
          itemId: payload.item.id,
          name: payload.item.name,
          image: payload.item.image,
          basePrice: payload.item.price,
          variantLabel: payload.variantLabel,
          variantDelta: payload.variantDelta,
          sugarLevel: payload.sugarLevel,
          extras: payload.extras,
          note: payload.note,
          quantity: payload.quantity,
        },
      ];
    });

    setLastAddedItem(payload.item);
    showToast(`${payload.item.name} ajouté`);
  };

  const quickAdd = (item: MenuItem) => {
    addToCart({
      item,
      quantity: 1,
      variantDelta: 0,
      extras: [],
    });
  };

  const quickDecrement = (itemId: string) => {
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((c) => c.itemId === itemId);
      if (idx === -1) return prev;
      const realIdx = prev.length - 1 - idx;
      const target = prev[realIdx];
      if (target.quantity <= 1) {
        return prev.filter((_, i) => i !== realIdx);
      }
      const next = [...prev];
      next[realIdx] = { ...target, quantity: target.quantity - 1 };
      return next;
    });
  };

  const updateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handleCheckout = async () => {
    const subtotal = cart.reduce((sum, c) => {
      const exSum = c.extras.reduce((s, e) => s + e.price, 0);
      return sum + (c.basePrice + c.variantDelta + exSum) * c.quantity;
    }, 0);

    const created = await api.submitOrder({
      tableNumber,
      serviceMode,
      items: cart,
      note: orderNote,
      subtotal,
      total: subtotal,
    });

    setLatestOrder(created);
    setCart([]);
    setOrderNote('');
    setView('receipt');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateTo = (nextView: AppView) => {
    setView(nextView);
    if (nextView === 'admin') {
      window.history.replaceState(null, '', '#admin');
    } else if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-[100dvh] relative">
      {/* Global Frosted Feedback Toast */}
      <AnimatePresence>
        {toast && view !== 'admin' && view !== 'receipt' && (
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.9 }}
            transition={SPRING_BOUNCY}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#003F2F]/92 backdrop-blur-xl text-[#DFAF71] text-xs font-bold shadow-xl flex items-center gap-2 pointer-events-none"
          >
            <Check className="w-3.5 h-3.5 text-[#61CE70]" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main View Router */}
      <AnimatePresence mode="wait">
        {view === 'home' && (
          <HomeView
            store={store}
            categories={categories}
            items={items}
            tableNumber={tableNumber}
            serviceMode={serviceMode}
            cart={cart}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectItem={setSelectedItem}
            onQuickAdd={quickAdd}
            onGoToBrowse={(catId, focusSearch) => {
              if (catId) setActiveCategoryId(catId);
              if (focusSearch) setFocusSearchTrigger((n) => n + 1);
              navigateTo('browse');
            }}
            onOpenTablePicker={() => setTablePickerOpen(true)}
            onOpenDrawer={() => setDrawerOpen(true)}
          />
        )}

        {view === 'browse' && (
          <BrowseView
            store={store}
            categories={categories}
            items={items}
            activeCategoryId={activeCategoryId}
            onChangeCategory={setActiveCategoryId}
            focusSearchTrigger={focusSearchTrigger}
            cart={cart}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectItem={setSelectedItem}
            onQuickAdd={quickAdd}
            onQuickDecrement={quickDecrement}
            onBackHome={() => navigateTo('home')}
            onOpenCart={() => navigateTo('cart')}
          />
        )}

        {view === 'cart' && (
          <CartView
            store={store}
            cart={cart}
            tableNumber={tableNumber}
            serviceMode={serviceMode}
            orderNote={orderNote}
            onChangeTableNumber={setTableNumber}
            onChangeServiceMode={setServiceMode}
            onChangeOrderNote={setOrderNote}
            onUpdateQty={updateCartQty}
            onClearCart={() => setCart([])}
            onBack={() => navigateTo('browse')}
            onOpenDrawer={() => setDrawerOpen(true)}
            onBrowseMenu={() => navigateTo('browse')}
            onCheckout={handleCheckout}
          />
        )}

        {view === 'receipt' && latestOrder && (
          <ReceiptScreen
            order={latestOrder}
            store={store}
            onNewOrder={() => {
              setLatestOrder(null);
              navigateTo('browse');
            }}
            onBackToMenu={() => navigateTo('home')}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            store={store}
            categories={categories}
            items={items}
            onRefreshMenu={refreshMenu}
            onUpdateStoreLocal={setStore}
            onExitAdmin={() => navigateTo('home')}
            onViewOrderReceipt={(ord) => {
              setLatestOrder(ord);
              navigateTo('receipt');
            }}
          />
        )}
      </AnimatePresence>

      {/* Floating Glass Dock on Home & Browse Views */}
      {(view === 'home' || view === 'browse') && (
        <FloatingDock
          currentView={view}
          cart={cart}
          lastAddedItem={lastAddedItem}
          onNavigate={navigateTo}
          onOpenLastAdded={() => {
            if (cart.length > 0) navigateTo('cart');
            else if (lastAddedItem) setSelectedItem(lastAddedItem);
          }}
        />
      )}

      {/* Product Detail Modal (Screenshot 4) */}
      <ItemDetailSheet
        item={selectedItem}
        store={store}
        categories={categories}
        extraItems={extraItems}
        isFavorite={selectedItem ? favorites.has(selectedItem.id) : false}
        onToggleFavorite={toggleFavorite}
        onClose={() => setSelectedItem(null)}
        onAddToCart={addToCart}
      />

      {/* Side Drawer & Table Picker */}
      <SideDrawer
        open={drawerOpen}
        store={store}
        tableNumber={tableNumber}
        serviceMode={serviceMode}
        onClose={() => setDrawerOpen(false)}
        onOpenTablePicker={() => setTablePickerOpen(true)}
        onOpenAdmin={() => navigateTo('admin')}
        onGoBrowse={() => navigateTo('browse')}
      />

      <TablePickerModal
        open={tablePickerOpen}
        store={store}
        tableNumber={tableNumber}
        serviceMode={serviceMode}
        onSelectTable={setTableNumber}
        onSelectMode={setServiceMode}
        onClose={() => setTablePickerOpen(false)}
      />
    </div>
  );
}

export default App;
