import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Gift, X } from 'lucide-react';
import initialMenuData from './data/initialMenu.json';
import type {
  AppLang,
  AppView,
  CartExtra,
  CartItem,
  Category,
  LoyaltyConfig,
  LoyaltyMember,
  LoyaltyNotification,
  MenuItem,
  OrderRecord,
  StoreConfig,
} from './types';
import * as api from './services/menuApi';
import { useT } from './i18n';
import { SPRING_BOUNCY } from './components/Bouncy';
import { HomeView } from './components/HomeView';
import { BrowseView } from './components/BrowseView';
import { FloatingDock } from './components/FloatingDock';
import { ItemDetailSheet } from './components/ItemDetailSheet';
import { CartView } from './components/CartView';
import { ReceiptScreen } from './components/ReceiptScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { SideDrawer, TablePickerModal } from './components/SideDrawer';
import { BrowseSkeleton, HomeSkeleton, WalletSkeleton } from './components/Skeletons';
import { WaiterCallModal, WifiModal } from './components/CafeUtilitiesModals';
import { WalletView } from './components/WalletView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { ClientAuthView } from './components/ClientAuthView';

const LS_CART_KEY = 'clickairouan_cart_v1';
const LS_FAVS_KEY = 'clickairouan_favs_v1';
const LS_TABLE_KEY = 'clickairouan_table_v1';
const LS_ACTIVE_ORDER_KEY = 'clickairouan_active_order_v1';
const LS_LANG_KEY = 'clickairouan_lang_v1';

const APP_MODE: 'client' | 'admin' =
  import.meta.env.VITE_APP_MODE === 'admin' ? 'admin' : 'client';

function readInitialView(): AppView {
  if (APP_MODE === 'admin') return 'admin';
  return 'home';
}

function readInitialTable(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = (params.get('table') || params.get('t') || '').trim();
  const match = raw.match(/(\d{1,2})/);
  if (match) return match[1].padStart(2, '0');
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
  const [loyaltyConfig, setLoyaltyConfig] = useState<LoyaltyConfig>(api.DEFAULT_LOYALTY_CONFIG);

  const [lang, setLang] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(LS_LANG_KEY);
      if (saved === 'fr' || saved === 'en' || saved === 'ar') return saved;
    } catch {
      // ignore
    }
    return 'fr';
  });

  const [initialLoading, setInitialLoading] = useState<boolean>(APP_MODE === 'client');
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
  const [latestOrder, setLatestOrder] = useState<OrderRecord | null>(() => {
    try {
      const raw = localStorage.getItem(LS_ACTIVE_ORDER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [lastEarnedPoints, setLastEarnedPoints] = useState<number>(0);

  // Loyalty / Wallet Session state
  const [loyaltyMember, setLoyaltyMember] = useState<LoyaltyMember | null>(() =>
    api.loadSavedLoyaltyMember()
  );
  const [loyaltyNotifications, setLoyaltyNotifications] = useState<LoyaltyNotification[]>([]);
  const [birthdayStatus, setBirthdayStatus] = useState<api.LoyaltyBirthdayStatus | null>(null);
  const [justAwardedStamp, setJustAwardedStamp] = useState(false);

  // Utility Modals
  const t = useT(lang);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);
  const [wifiModalOpen, setWifiModalOpen] = useState(false);
  const [waiterModalOpen, setWaiterModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupEmail, setPopupEmail] = useState('');
  const [popupBusy, setPopupBusy] = useState(false);
  const [popupError, setPopupError] = useState<string | null>(null);

  useEffect(() => {
    if (APP_MODE !== 'client' || initialLoading || loyaltyMember) {
      setPopupOpen(false);
      return;
    }
    try {
      if (localStorage.getItem('ck_popup_dismissed_v1') === '1') return;
    } catch {
      // ignore
    }
    let fired = false;
    const triggerPopup = () => {
      if (fired) return;
      fired = true;
      setPopupOpen(true);
    };
    const timer = window.setTimeout(triggerPopup, 8500);
    const onMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 4) triggerPopup();
    };
    document.addEventListener('mouseleave', onMouseLeave);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [initialLoading, loyaltyMember]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_LANG_KEY, lang);
    } catch {
      // ignore
    }
    if (APP_MODE === 'client') {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    } else {
      document.documentElement.lang = 'fr';
      document.documentElement.dir = 'ltr';
    }
  }, [lang]);

  const refreshMenu = useCallback(async () => {
    try {
      const data = await api.fetchMenu();
      setStore(data.store);
      setCategories(data.categories);
      setItems(data.items);
      if (data.loyaltyConfig) setLoyaltyConfig(data.loyaltyConfig);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMenu();
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [refreshMenu]);

  // Refresh loyalty session & sync Web Push when permission is already granted
  useEffect(() => {
    if (!loyaltyMember?.id) return;
    api.fetchLoyaltyMember(loyaltyMember.id).then((res) => {
      if (!res) return;
      setLoyaltyMember(res.member);
      setLoyaltyConfig(res.loyaltyConfig);
      setLoyaltyNotifications(res.notifications);
      setBirthdayStatus(res.birthdayStatus);
      if (Array.isArray(res.member.favorites)) {
        setFavorites(new Set(res.member.favorites));
      }
    });
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      loyaltyMember.notificationsEnabled !== false
    ) {
      api.subscribeWebPush(loyaltyMember.id).catch(() => {});
    }

    // Automatic café proximity trigger when browser GPS permission is already granted
    if (
      APP_MODE === 'client' &&
      typeof window !== 'undefined' &&
      'geolocation' in navigator &&
      loyaltyMember.notificationsEnabled !== false
    ) {
      let stopped = false;
      const checkProximity = async () => {
        if (stopped) return;
        try {
          const perm = navigator.permissions
            ? await navigator.permissions.query({ name: 'geolocation' })
            : null;
          if (!perm || perm.state !== 'granted') return;
          const lastPing = Number(localStorage.getItem('ck_last_prox_ping') || '0');
          if (Date.now() - lastPing < 900000) return;
          localStorage.setItem('ck_last_prox_ping', String(Date.now()));
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              if (stopped) return;
              const prox = await api
                .reportMemberProximity({
                  memberId: loyaltyMember.id,
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                })
                .catch(() => null);
              if (!stopped && prox?.triggered) {
                const updated = await api.fetchLoyaltyMember(loyaltyMember.id);
                if (updated) {
                  setLoyaltyMember(updated.member);
                  setLoyaltyNotifications(updated.notifications);
                }
              }
            },
            () => {},
            { enableHighAccuracy: false, timeout: 7000, maximumAge: 120000 }
          );
        } catch {
          // ignore unsupported Permissions API
        }
      };
      checkProximity();
      const onVis = () => {
        if (document.visibilityState === 'visible') checkProximity();
      };
      document.addEventListener('visibilitychange', onVis);
      return () => {
        stopped = true;
        document.removeEventListener('visibilitychange', onVis);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loyaltyMember?.id]);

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

  useEffect(() => {
    try {
      if (latestOrder) {
        localStorage.setItem(LS_ACTIVE_ORDER_KEY, JSON.stringify(latestOrder));
      } else {
        localStorage.removeItem(LS_ACTIVE_ORDER_KEY);
      }
    } catch {
      // ignore
    }
  }, [latestOrder]);

  useEffect(() => {
    if (APP_MODE !== 'client' || !latestOrder?.id || latestOrder.status === 'served') return;
    let active = true;
    const syncOrder = async () => {
      try {
        const updated = await api.fetchOrderById(latestOrder.id);
        if (active && updated && updated.status !== latestOrder.status) {
          setLatestOrder(updated);
        }
      } catch {
        // ignore transient network error
      }
    };
    syncOrder();
    const onFocus = () => syncOrder();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    const iv = setInterval(syncOrder, 2500);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      clearInterval(iv);
    };
  }, [latestOrder?.id, latestOrder?.status]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const extraItems = useMemo(() => {
    const extraCat = categories.find((c) => c.name.trim().toLowerCase() === 'extra');
    if (!extraCat) return [];
    return items.filter((i) => i.categoryId === extraCat.id && i.available);
  }, [categories, items]);

  const toggleFavorite = (id: string) => {
    const next = new Set(favorites);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setFavorites(next);
    if (loyaltyMember?.id) {
      api.updateLoyaltyMember(loyaltyMember.id, { favorites: Array.from(next) }).then((updated) => {
        if (updated?.member) {
          setLoyaltyMember(updated.member);
          api.saveLocalLoyaltyMember(updated.member);
        }
      });
    }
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
    if (loyaltyMember?.id) {
      void api.trackMemberActivity({
        memberId: loyaltyMember.id,
        eventType: 'cart_add',
        itemName: payload.item.name,
        cartCount: cart.length + 1,
      });
    }
  };

  const handleSelectItem = (item: MenuItem) => {
    setSelectedItem(item);
    if (loyaltyMember?.id) {
      void api.trackMemberActivity({
        memberId: loyaltyMember.id,
        eventType: 'browse',
        itemName: item.name,
      });
    }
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
      memberId: loyaltyMember?.id,
    });

    if (created.loyaltyAwarded) {
      setLoyaltyMember(created.loyaltyAwarded.member);
      api.saveLocalLoyaltyMember(created.loyaltyAwarded.member);
      setLastEarnedPoints(created.loyaltyAwarded.pointsEarned);
      setJustAwardedStamp(true);
      setTimeout(() => setJustAwardedStamp(false), 6000);
    } else {
      setLastEarnedPoints(0);
    }

    setLatestOrder(created);
    setCart([]);
    setLastAddedItem(null);
    setOrderNote('');
    setView('receipt');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateTo = (nextView: AppView) => {
    if (APP_MODE === 'client' && nextView === 'admin') return;
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const unreadNotifications = loyaltyNotifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-[100dvh] relative">
      {/* Global Frosted Feedback Toast */}
      <AnimatePresence>
        {toast && view !== 'admin' && view !== 'receipt' && view !== 'wallet' && (
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.9 }}
            transition={SPRING_BOUNCY}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#003F2F]/92 backdrop-blur-xl text-[#DFAF71] text-xs font-bold shadow-xl flex items-center gap-2 pointer-events-none max-w-[92vw] text-center"
          >
            <Check className="w-3.5 h-3.5 text-[#61CE70] shrink-0" />
            <span className="truncate">{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main View Router with Skeleton Loaders */}
      <AnimatePresence mode="wait">
        {view === 'home' &&
          (initialLoading ? (
            <HomeSkeleton />
          ) : (
            <HomeView
              store={store}
              lang={lang}
              categories={categories}
              items={items}
              tableNumber={tableNumber}
              serviceMode={serviceMode}
              cart={cart}
              favorites={favorites}
              loyaltyMember={loyaltyMember}
              activeOrder={
                latestOrder && latestOrder.status !== 'served' ? latestOrder : null
              }
              onToggleFavorite={toggleFavorite}
              onSelectItem={handleSelectItem}
              onQuickAdd={quickAdd}
              onGoToBrowse={(catId, focusSearch) => {
                if (catId) setActiveCategoryId(catId);
                if (focusSearch) setFocusSearchTrigger((n) => n + 1);
                navigateTo('browse');
              }}
              onOpenTablePicker={() => setTablePickerOpen(true)}
              onOpenDrawer={() => setDrawerOpen(true)}
              onOpenAuth={() => navigateTo('auth')}
              onOpenTracking={() => navigateTo('tracking')}
            />
          ))}

        {view === 'browse' &&
          (initialLoading ? (
            <BrowseSkeleton />
          ) : (
            <BrowseView
              store={store}
              lang={lang}
              categories={categories}
              items={items}
              activeCategoryId={activeCategoryId}
              onChangeCategory={setActiveCategoryId}
              focusSearchTrigger={focusSearchTrigger}
              cart={cart}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onSelectItem={handleSelectItem}
              onQuickAdd={quickAdd}
              onQuickDecrement={quickDecrement}
              onBackHome={() => navigateTo('home')}
              onOpenCart={() => navigateTo('cart')}
            />
          ))}

        {view === 'cart' && (
          <CartView
            store={store}
            lang={lang}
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
            lang={lang}
            pointsEarned={lastEarnedPoints}
            onTrackOrder={() => navigateTo('tracking')}
            onNewOrder={() => {
              navigateTo(APP_MODE === 'admin' ? 'admin' : 'browse');
            }}
            onBackToMenu={() => navigateTo(APP_MODE === 'admin' ? 'admin' : 'home')}
          />
        )}

        {view === 'tracking' && latestOrder && (
          <OrderTrackingView
            order={latestOrder}
            store={store}
            lang={lang}
            member={loyaltyMember}
            pointsEarned={lastEarnedPoints}
            onOrderUpdated={setLatestOrder}
            onOpenWallet={() => navigateTo('wallet')}
            onOpenWaiterCall={() => setWaiterModalOpen(true)}
            onNewOrder={() => {
              navigateTo('browse');
            }}
            onBackToMenu={() => navigateTo('home')}
          />
        )}

        {view === 'auth' && (
          <ClientAuthView
            store={store}
            lang={lang}
            localFavorites={Array.from(favorites)}
            member={loyaltyMember}
            onOpenWallet={() => navigateTo('wallet')}
            onLogout={() => {
              api.saveLocalLoyaltyMember(null);
              setLoyaltyMember(null);
              setLoyaltyNotifications([]);
              setBirthdayStatus(null);
            }}
            onAuthSuccess={(payload) => {
              setLoyaltyMember(payload.member);
              setLoyaltyConfig(payload.loyaltyConfig);
              setLoyaltyNotifications(payload.notifications);
              setBirthdayStatus(payload.birthdayStatus);
              if (Array.isArray(payload.member.favorites)) {
                setFavorites(new Set(payload.member.favorites));
              }
              navigateTo('wallet');
            }}
            onBack={() => navigateTo('home')}
          />
        )}

        {view === 'wallet' &&
          (initialLoading ? (
            <WalletSkeleton />
          ) : (
            <WalletView
              store={store}
              lang={lang}
              loyaltyConfig={loyaltyConfig}
              member={loyaltyMember}
              notifications={loyaltyNotifications}
              birthdayStatus={birthdayStatus}
              justAwardedStamp={justAwardedStamp}
              onSessionUpdate={(payload) => {
                setLoyaltyMember(payload.member);
                if (payload.loyaltyConfig) setLoyaltyConfig(payload.loyaltyConfig);
                if (payload.notifications) setLoyaltyNotifications(payload.notifications);
                if (payload.birthdayStatus !== undefined) {
                  setBirthdayStatus(payload.birthdayStatus);
                }
                if (payload.member?.favorites) {
                  setFavorites(new Set(payload.member.favorites));
                }
              }}
              onOpenAuth={() => navigateTo('auth')}
              onOpenBrowseFavorites={() => navigateTo('browse')}
              onBack={() => navigateTo('home')}
            />
          ))}

        {APP_MODE === 'admin' && view === 'admin' && (
          <AdminDashboard
            store={store}
            categories={categories}
            items={items}
            onRefreshMenu={refreshMenu}
            onUpdateStoreLocal={setStore}
          />
        )}
      </AnimatePresence>

      {/* Floating Glass Dock on Home & Browse Views */}
      {(view === 'home' || view === 'browse') && (
        <FloatingDock
          currentView={view}
          lang={lang}
          cart={cart}
          lastAddedItem={lastAddedItem}
          onNavigate={navigateTo}
          onOpenLastAdded={() => {
            if (cart.length > 0) navigateTo('cart');
            else if (lastAddedItem) setSelectedItem(lastAddedItem);
          }}
        />
      )}

      {/* Product Detail Modal */}
      <ItemDetailSheet
        item={selectedItem}
        store={store}
        lang={lang}
        categories={categories}
        extraItems={extraItems}
        isFavorite={selectedItem ? favorites.has(selectedItem.id) : false}
        onToggleFavorite={toggleFavorite}
        onClose={() => setSelectedItem(null)}
        onAddToCart={addToCart}
      />

      {/* Side Drawer & Table Picker & Café Utilities */}
      <SideDrawer
        open={drawerOpen}
        store={store}
        lang={lang}
        tableNumber={tableNumber}
        serviceMode={serviceMode}
        loyaltyMember={loyaltyMember}
        onChangeLang={setLang}
        onClose={() => setDrawerOpen(false)}
        onOpenTablePicker={() => setTablePickerOpen(true)}
        onOpenWallet={() => navigateTo('wallet')}
        onOpenAuth={() => navigateTo('auth')}
        onOpenWifi={() => setWifiModalOpen(true)}
        onOpenWaiterCall={() => setWaiterModalOpen(true)}
        onGoBrowse={() => navigateTo('browse')}
      />

      <TablePickerModal
        open={tablePickerOpen}
        store={store}
        lang={lang}
        tableNumber={tableNumber}
        serviceMode={serviceMode}
        onSelectTable={setTableNumber}
        onSelectMode={setServiceMode}
        onClose={() => setTablePickerOpen(false)}
      />

      <WifiModal open={wifiModalOpen} store={store} lang={lang} onClose={() => setWifiModalOpen(false)} />

      <WaiterCallModal
        open={waiterModalOpen}
        store={store}
        lang={lang}
        tableNumber={tableNumber}
        onChangeTable={setTableNumber}
        onClose={() => setWaiterModalOpen(false)}
        onCalledSuccess={(reason) =>
          showToast(
            unreadNotifications >= 0
              ? `${reason} (${tableNumber})`
              : `${reason} (${tableNumber})`
          )
        }
      />

      {/* Non-blocking 8s / Exit-Intent Acquisition Popup (-10% + 1er Tampon) */}
      <AnimatePresence>
        {APP_MODE === 'client' &&
          popupOpen &&
          !loyaltyMember &&
          (view === 'home' || view === 'browse') && (
            <motion.div
              data-testid="acquisition-popup-card"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={SPRING_BOUNCY}
              className="fixed bottom-24 inset-x-4 sm:start-auto sm:end-6 sm:w-[360px] z-30 rounded-[26px] bg-[#003F2F] text-white p-4 shadow-2xl border border-[#DFAF71]/35 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#DFAF71] text-[#003F2F] flex items-center justify-center shrink-0">
                    <Gift className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9px] font-bold uppercase tracking-widest text-[#DFAF71]">
                      {t.popupBadge}
                    </span>
                    <p className="text-xs font-extrabold leading-tight">{t.popupTitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPopupOpen(false);
                    try {
                      localStorage.setItem('ck_popup_dismissed_v1', '1');
                    } catch {
                      // ignore
                    }
                  }}
                  aria-label={t.popupDismiss}
                  className="w-7 h-7 rounded-full bg-white/10 text-white/80 hover:bg-white/20 flex items-center justify-center shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-white/80 leading-relaxed">{t.popupSubtitle}</p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanEmail = popupEmail.trim();
                  if (!cleanEmail || !cleanEmail.includes('@')) {
                    setPopupError(t.authValidationNameEmail);
                    return;
                  }
                  setPopupBusy(true);
                  setPopupError(null);
                  try {
                    const res = await api.capturePopupLead({
                      email: cleanEmail,
                      localFavorites: Array.from(favorites),
                    });
                    setLoyaltyMember(res.member);
                    setLoyaltyConfig(res.loyaltyConfig);
                    setLoyaltyNotifications(res.notifications);
                    api.saveLocalLoyaltyMember(res.member);
                    setPopupOpen(false);
                    try {
                      localStorage.setItem('ck_popup_dismissed_v1', '1');
                    } catch {
                      // ignore
                    }
                    showToast(`${res.welcomeCode} · +1`);
                  } catch (err) {
                    setPopupError(err instanceof Error ? err.message : 'Erreur');
                  } finally {
                    setPopupBusy(false);
                  }
                }}
                className="space-y-2"
              >
                <input
                  type="email"
                  required
                  value={popupEmail}
                  onChange={(e) => setPopupEmail(e.target.value)}
                  placeholder={t.authEmailPlaceholder}
                  className="w-full box-border rounded-full bg-white px-3.5 py-2 text-xs text-[#003F2F] placeholder:text-[#66706B] focus:outline-none"
                />
                {popupError && <p className="text-[10px] text-[#DFAF71]">{popupError}</p>}
                <button
                  type="submit"
                  disabled={popupBusy}
                  className="w-full py-2.5 px-4 rounded-full bg-[#DFAF71] text-[#003F2F] text-xs font-extrabold shadow-sm disabled:opacity-60"
                >
                  {popupBusy ? '...' : t.popupCta}
                </button>
              </form>
            </motion.div>
          )}
      </AnimatePresence>
    </div>
  );
}

export default App;
