import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bell,
  BellRing,
  Cake,
  Check,
  ClipboardList,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Gift,
  ImagePlus,
  KeyRound,
  Layers,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import type {
  Category,
  ItemVariant,
  LoyaltyConfig,
  LoyaltyMember,
  LoyaltyNotification,
  MenuItem,
  OrderRecord,
  StoreConfig,
  WaiterCall,
  WeeklyDayHour,
} from '../types';
import {
  BouncyButton,
  SPRING_BOUNCY,
  SPRING_SHEET,
  formatDT,
  prettifyCategoryName,
} from './Bouncy';
import { AdminSkeleton } from './Skeletons';
import * as api from '../services/menuApi';

interface AdminDashboardProps {
  store: StoreConfig;
  categories: Category[];
  items: MenuItem[];
  onRefreshMenu: () => Promise<void>;
  onUpdateStoreLocal: (s: StoreConfig) => void;
  onExitAdmin: () => void;
  onViewOrderReceipt: (order: OrderRecord) => void;
}

type AdminTab = 'items' | 'categories' | 'orders' | 'loyalty' | 'settings';

const DEFAULT_WEEKLY_HOURS: WeeklyDayHour[] = [
  { key: 'mon', open: '08h00', close: '23h00', closed: false },
  { key: 'tue', open: '08h00', close: '23h00', closed: false },
  { key: 'wed', open: '08h00', close: '23h00', closed: false },
  { key: 'thu', open: '08h00', close: '23h00', closed: false },
  { key: 'fri', open: '08h00', close: '23h00', closed: false },
  { key: 'sat', open: '08h00', close: '23h00', closed: false },
  { key: 'sun', open: '08h00', close: '23h00', closed: false },
];

const DAY_LABELS_FR: Record<WeeklyDayHour['key'], string> = {
  mon: 'Lun',
  tue: 'Mar',
  wed: 'Mer',
  thu: 'Jeu',
  fri: 'Ven',
  sat: 'Sam',
  sun: 'Dim',
};

// Crisp two-tone cafe service bell synthesized with Web Audio API
function playWaiterBellChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const ring = (freq: number, start: number, duration: number, peak = 0.24) => {
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      harm.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      harm.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      harm.start(start);
      osc.stop(start + duration);
      harm.stop(start + duration);
    };

    ring(880, now, 0.55, 0.26);
    ring(1174.66, now + 0.14, 0.75, 0.3);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio context autoplay restrictions until user interacts
  }
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  store,
  categories,
  items,
  onRefreshMenu,
  onUpdateStoreLocal,
  onExitAdmin,
  onViewOrderReceipt,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('ck_admin_unlocked') === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const [tab, setTab] = useState<AdminTab>('items');
  const [toast, setToast] = useState<string | null>(null);
  const [bootLoading, setBootLoading] = useState(true);

  // Sound & push alert state for waiter calls and live orders
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ck_admin_sound') !== '0';
    } catch {
      return true;
    }
  });
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const seenWaiterIdsRef = useRef<Set<string>>(new Set());
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const initializedAlertsRef = useRef(false);

  // Items state
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'all' | 'unavailable' | 'bestsellers'>('all');
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null);
  const [isNewItem, setIsNewItem] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  // Categories state
  const [editingCat, setEditingCat] = useState<Partial<Category> | null>(null);
  const [isNewCat, setIsNewCat] = useState(false);

  // Orders & Waiter calls state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [waiterCalls, setWaiterCalls] = useState<WaiterCall[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Loyalty / Fidelity Card & Email/Push Retention Funnel Admin state
  const [loyaltyCfg, setLoyaltyCfg] = useState<LoyaltyConfig>(api.DEFAULT_LOYALTY_CONFIG);
  const [loyaltyMembers, setLoyaltyMembers] = useState<LoyaltyMember[]>([]);
  const [loyaltyNotifications, setLoyaltyNotifications] = useState<LoyaltyNotification[]>([]);
  const [loyaltySegments, setLoyaltySegments] = useState({
    engagedCount: 0,
    coldCount: 0,
    nearRewardCount: 0,
    vipCount: 0,
  });
  const [emailStatus, setEmailStatus] = useState<{ configured: boolean; provider: string }>({
    configured: false,
    provider: 'none',
  });
  const [pushSubscriberCount, setPushSubscriberCount] = useState(0);
  const [runningCampaigns, setRunningCampaigns] = useState(false);
  const [loadingLoyalty, setLoadingLoyalty] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [notifTarget, setNotifTarget] = useState('all');
  const [notifType, setNotifType] = useState<LoyaltyNotification['type']>('offer');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [sendNotifEmail, setSendNotifEmail] = useState(true);

  // Settings draft
  const [storeDraft, setStoreDraft] = useState<StoreConfig>(store);

  useEffect(() => {
    setStoreDraft({
      ...store,
      weeklyHours:
        Array.isArray(store.weeklyHours) && store.weeklyHours.length === 7
          ? store.weeklyHours
          : DEFAULT_WEEKLY_HOURS,
    });
  }, [store]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('ck_admin_sound', next ? '1' : '0');
      } catch {
        // ignore
      }
      if (next) playWaiterBellChime();
      return next;
    });
  };

  const enableAdminPush = async () => {
    const res = await api.subscribeWebPush('admin_staff');
    if (res.permission === 'granted') {
      setPushSubscribed(true);
      playWaiterBellChime();
      showToast(
        res.vapidConfigured
          ? 'Alertes Push & sonnerie activées'
          : 'Alertes navigateur & sonnerie activées'
      );
    } else {
      playWaiterBellChime();
      showToast('Alerte sonore active dans Admin Studio');
    }
  };

  const loadOrders = async (silent = false) => {
    if (!silent) setLoadingOrders(true);
    try {
      const [list, calls] = await Promise.all([api.fetchOrders(), api.fetchWaiterCalls()]);
      setOrders(list);
      setWaiterCalls(calls);

      if (!initializedAlertsRef.current) {
        calls.forEach((c) => seenWaiterIdsRef.current.add(c.id));
        list.forEach((o) => seenOrderIdsRef.current.add(o.id));
        initializedAlertsRef.current = true;
      } else {
        const freshCalls = calls.filter(
          (c) => c.status === 'pending' && !seenWaiterIdsRef.current.has(c.id)
        );
        const freshOrders = list.filter((o) => !seenOrderIdsRef.current.has(o.id));

        freshCalls.forEach((c) => seenWaiterIdsRef.current.add(c.id));
        freshOrders.forEach((o) => seenOrderIdsRef.current.add(o.id));

        if (freshCalls.length > 0 || freshOrders.length > 0) {
          if (soundEnabled) playWaiterBellChime();
          if (freshCalls.length > 0) {
            const latestCall = freshCalls[0];
            showToast(`Appel Table ${latestCall.tableNumber} : ${latestCall.reason}`);
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification(`Table ${latestCall.tableNumber} - Serveur demandé`, {
                body: latestCall.reason,
                icon: '/images/brand/clickairouan-icon.png',
              });
            }
          } else if (freshOrders.length > 0) {
            const latestOrder = freshOrders[0];
            showToast(`Nouvelle commande #${latestOrder.orderNumber}`);
          }
        }
      }
    } finally {
      if (!silent) setLoadingOrders(false);
    }
  };

  const loadLoyalty = async () => {
    setLoadingLoyalty(true);
    try {
      const data = await api.fetchLoyaltyAdminData();
      setLoyaltyCfg(data.loyaltyConfig);
      setLoyaltyMembers(data.members);
      setLoyaltyNotifications(data.notifications);
      if (data.segments) setLoyaltySegments(data.segments);
      if (data.emailStatus) setEmailStatus(data.emailStatus);
      if (typeof data.pushSubscriberCount === 'number') {
        setPushSubscriberCount(data.pushSubscriberCount);
      }
    } finally {
      setLoadingLoyalty(false);
    }
  };

  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    const bootstrap = async () => {
      setBootLoading(true);
      await loadOrders(true);
      if (active) setBootLoading(false);
    };
    bootstrap();

    const iv = setInterval(() => {
      loadOrders(true);
    }, 5000);
    return () => {
      active = false;
      clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, soundEnabled]);

  useEffect(() => {
    if (!unlocked) return;
    if (tab === 'loyalty') {
      loadLoyalty();
    }
  }, [unlocked, tab]);

  const tryUnlock = async (code: string) => {
    const ok = await api.verifyAdminPin(code);
    if (ok) {
      setUnlocked(true);
      setPinError(false);
      try {
        sessionStorage.setItem('ck_admin_unlocked', '1');
      } catch {
        // ignore
      }
    } else {
      setPinError(true);
      setPinInput('');
    }
  };

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.order - b.order),
    [categories]
  );

  const catNameMap = useMemo(() => {
    const m = new Map<string, string>();
    categories.forEach((c) => m.set(c.id, prettifyCategoryName(c.name)));
    return m;
  }, [categories]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .sort((a, b) => a.order - b.order)
      .filter((it) => {
        if (filterCat !== 'ALL' && it.categoryId !== filterCat) return false;
        if (stockFilter === 'unavailable' && it.available) return false;
        if (stockFilter === 'bestsellers' && !it.isBestseller) return false;
        if (q) {
          return (
            it.name.toLowerCase().includes(q) ||
            it.description.toLowerCase().includes(q) ||
            it.ingredient.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [items, filterCat, stockFilter, search]);

  const handleToggleAvailable = async (item: MenuItem) => {
    await api.updateMenuItem(item.id, { available: !item.available });
    await onRefreshMenu();
    showToast(item.available ? `${item.name} marqué épuisé` : `${item.name} remis disponible`);
  };

  const handleToggleBestseller = async (item: MenuItem) => {
    await api.updateMenuItem(item.id, { isBestseller: !item.isBestseller });
    await onRefreshMenu();
  };

  const handleMoveItem = async (item: MenuItem, dir: -1 | 1) => {
    const idx = filteredItems.findIndex((i) => i.id === item.id);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= filteredItems.length) return;
    const allSorted = [...items].sort((a, b) => a.order - b.order);
    const aIdx = allSorted.findIndex((i) => i.id === filteredItems[idx].id);
    const bIdx = allSorted.findIndex((i) => i.id === filteredItems[targetIdx].id);
    const copy = [...allSorted];
    const [removed] = copy.splice(aIdx, 1);
    copy.splice(bIdx, 0, removed);
    await api.reorderMenuItems(copy.map((i) => i.id));
    await onRefreshMenu();
  };

  const handleDuplicateItem = async (item: MenuItem) => {
    await api.createMenuItem({
      ...item,
      id: undefined,
      name: `${item.name} (copie)`,
      order: items.length + 1,
    });
    await onRefreshMenu();
    showToast(`Article dupliqué : ${item.name}`);
  };

  const handleDeleteItem = async (item: MenuItem) => {
    if (!window.confirm(`Supprimer définitivement « ${item.name} » ?`)) return;
    await api.deleteMenuItem(item.id);
    await onRefreshMenu();
    setEditingItem(null);
    showToast(`Supprimé : ${item.name}`);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.name?.trim()) return;
    setSavingItem(true);
    try {
      if (isNewItem) {
        await api.createMenuItem(editingItem);
        showToast(`Article créé : ${editingItem.name}`);
      } else if (editingItem.id) {
        await api.updateMenuItem(editingItem.id, editingItem);
        showToast(`Enregistré : ${editingItem.name}`);
      }
      await onRefreshMenu();
      setEditingItem(null);
    } finally {
      setSavingItem(false);
    }
  };

  const handleImageUpload = async (
    file: File,
    onDone: (uploadedUrl: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const uploadedUrl = await api.uploadImageDataUrl(dataUrl, file.name);
      onDone(uploadedUrl);
      showToast('Photo téléversée avec succès');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat || !editingCat.name?.trim()) return;
    if (isNewCat) {
      await api.createCategory(editingCat);
      showToast(`Catégorie créée : ${editingCat.name}`);
    } else if (editingCat.id) {
      await api.updateCategory(editingCat.id, editingCat);
      showToast(`Catégorie mise à jour`);
    }
    await onRefreshMenu();
    setEditingCat(null);
  };

  const handleMoveCategory = async (cat: Category, dir: -1 | 1) => {
    const idx = sortedCategories.findIndex((c) => c.id === cat.id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= sortedCategories.length) return;
    const copy = [...sortedCategories];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    await api.reorderCategories(copy.map((c) => c.id));
    await onRefreshMenu();
  };

  const handleDeleteCategory = async (cat: Category) => {
    const count = items.filter((i) => i.categoryId === cat.id).length;
    const msg =
      count > 0
        ? `La catégorie « ${cat.name} » contient ${count} article(s). Voulez-vous la supprimer ?`
        : `Supprimer la catégorie « ${cat.name} » ?`;
    if (!window.confirm(msg)) return;
    await api.deleteCategory(cat.id);
    await onRefreshMenu();
    showToast(`Catégorie supprimée`);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await api.updateStoreConfig(storeDraft);
    onUpdateStoreLocal(saved);
    await onRefreshMenu();
    showToast('Paramètres enregistrés');
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ store, categories, items }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clickairouan-menu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetMenu = async () => {
    if (
      !window.confirm(
        'Réinitialiser toute la carte aux valeurs extraites originales (e-shkoon) ?'
      )
    )
      return;
    await api.resetMenuToDefault();
    await onRefreshMenu();
    showToast('Menu réinitialisé avec succès');
  };

  // PIN Lock Gate
  if (!unlocked) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-[100dvh] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-sm glass-card rounded-[32px] p-6 sm:p-7 space-y-5 text-center shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9" />
            <img
              src={store.iconUrl || '/images/brand/clickairouan-icon.png'}
              alt={store.name}
              className="w-10 h-10 object-contain"
            />
            <div className="w-9" />
          </div>

          <div className="space-y-1">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-lg">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#003F2F] pt-2">Espace Admin Mobile</h1>
            <p className="text-xs text-[#66706B]">
              Contrôle complet du menu, des prix, photos et commandes de {store.name}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              tryUnlock(pinInput);
            }}
            className="space-y-3"
          >
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Code PIN"
              autoFocus
              className={`w-full text-center tracking-[0.4em] text-lg font-bold py-3.5 px-4 rounded-2xl glass-panel border focus:outline-none focus:ring-2 ${
                pinError
                  ? 'border-[#6A1413] ring-[#6A1413]/30'
                  : 'border-[#003F2F]/15 focus:ring-[#003F2F]/25'
              }`}
            />
            {pinError && (
              <p className="text-xs font-semibold text-[#6A1413]">
                Code PIN incorrect. Veuillez réessayer.
              </p>
            )}

            <BouncyButton
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm shadow-lg shadow-[#003F2F]/25 flex items-center justify-center gap-2"
            >
              <Unlock className="w-4 h-4" />
              Déverrouiller l’administration
            </BouncyButton>
          </form>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      key="admin-dashboard"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="min-h-[100dvh] pb-24"
    >
      {/* Floating Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.92 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold shadow-2xl flex items-center gap-2"
          >
            <Check className="w-4 h-4 text-[#61CE70]" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Top Admin Header */}
      <header className="sticky top-0 z-30 glass-panel border-b border-[#003F2F]/8 px-4 sm:px-6 lg:px-10 py-3">
        <div className="max-w-6xl mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {tab !== 'items' ? (
                <BouncyButton
                  onClick={() => setTab('items')}
                  className="px-3.5 py-2 rounded-full glass-card border border-[#003F2F]/20 text-xs font-bold text-[#003F2F] flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Retour
                </BouncyButton>
              ) : (
                <div className="px-3 py-1.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Admin Studio
                </div>
              )}
              <div>
                <h1 className="text-base sm:text-lg font-bold text-[#003F2F] leading-tight">
                  Admin Studio
                </h1>
                <p className="text-[11px] text-[#66706B]">
                  {items.length} articles · {categories.length} catégories
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <BouncyButton
                onClick={toggleSound}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  soundEnabled
                    ? 'bg-[#003F2F]/10 text-[#003F2F]'
                    : 'bg-[#6A1413]/12 text-[#6A1413]'
                }`}
                title={soundEnabled ? 'Son alerte activé (cliquer pour couper)' : 'Son coupé'}
                aria-label="Son alerte"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </BouncyButton>

              <BouncyButton
                onClick={enableAdminPush}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  pushSubscribed
                    ? 'bg-[#61CE70]/25 text-[#003F2F]'
                    : 'glass-card text-[#003F2F]'
                }`}
                title="Activer alertes navigateur & tester sonnerie"
                aria-label="Notifications serveur"
              >
                <Bell className="w-4 h-4" />
              </BouncyButton>

              <BouncyButton
                onClick={onExitAdmin}
                className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
                title="Ouvrir le menu client (nouvel onglet)"
                aria-label="Ouvrir le menu client"
              >
                <ExternalLink className="w-4 h-4" />
              </BouncyButton>

              <BouncyButton
                onClick={() => {
                  setUnlocked(false);
                  sessionStorage.removeItem('ck_admin_unlocked');
                }}
                className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
                title="Verrouiller"
                aria-label="Verrouiller"
              >
                <Lock className="w-4 h-4" />
              </BouncyButton>
            </div>
          </div>

          {/* 5 Mobile-First Segmented Navigation Tabs */}
          <div className="grid grid-cols-5 gap-1 bg-[#003F2F]/6 p-1 rounded-[20px]">
            {(
              [
                ['items', 'Articles', Layers],
                ['categories', 'Catégories', FolderKanban],
                ['orders', 'Commandes', ClipboardList],
                ['loyalty', 'Fidélité', CreditCard],
                ['settings', 'Réglages', Settings],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = tab === key;
              const pendingWaiters =
                key === 'orders'
                  ? waiterCalls.filter((c) => c.status === 'pending').length
                  : 0;
              return (
                <BouncyButton
                  key={key}
                  onClick={() => setTab(key)}
                  className={`relative py-2 px-1 rounded-[16px] text-[10px] sm:text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-all ${
                    active
                      ? 'bg-[#003F2F] text-[#DFAF71] shadow-md'
                      : 'text-[#003F2F]/70 hover:text-[#003F2F]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                  {pendingWaiters > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#6A1413] animate-ping" />
                  )}
                </BouncyButton>
              );
            })}
          </div>
        </div>
      </header>

      {/* Persistent Live Waiter Alert Banner across all Admin tabs */}
      <AnimatePresence>
        {waiterCalls.some((c) => c.status === 'pending') && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-3">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-[22px] bg-[#6A1413] text-white px-4 py-3 flex items-center justify-between gap-3 shadow-lg shadow-[#6A1413]/25"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BellRing className="w-5 h-5 text-[#DFAF71] animate-bounce shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    Appel Serveur en attente (
                    {waiterCalls.filter((c) => c.status === 'pending').length})
                  </div>
                  <div className="text-[11px] text-white/85 truncate">
                    Table {waiterCalls.find((c) => c.status === 'pending')?.tableNumber} ·{' '}
                    {waiterCalls.find((c) => c.status === 'pending')?.reason}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <BouncyButton
                  onClick={() => setTab('orders')}
                  className="px-3 py-1.5 rounded-full bg-[#DFAF71] text-[#003F2F] text-[11px] font-extrabold"
                >
                  Ouvrir
                </BouncyButton>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {bootLoading ? (
        <AdminSkeleton />
      ) : (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-4">
        {/* TAB 1: ARTICLES (FULL LIST & EDIT) */}
        {tab === 'items' && (
          <div className="space-y-4">
            {/* Search + Add New Button */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1 relative flex items-center">
                <Search className="w-4 h-4 text-[#66706B] absolute left-4 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un article, prix, ingrédient..."
                  className="w-full h-11 pl-10 pr-9 rounded-full glass-card border border-[#003F2F]/22 text-sm text-[#003F2F] focus:outline-none focus:border-[#003F2F]/60"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 text-[#66706B]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <BouncyButton
                onClick={() => {
                  setIsNewItem(true);
                  setEditingItem({
                    categoryId: filterCat !== 'ALL' ? filterCat : sortedCategories[0]?.id || '',
                    name: '',
                    description: '',
                    ingredient: '',
                    price: 5.0,
                    image: '',
                    available: true,
                    isBestseller: false,
                    isNew: true,
                    rating: 4.8,
                    variants: [],
                  });
                }}
                className="h-11 px-5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#003F2F]/20 shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                Ajouter un article
              </BouncyButton>
            </div>

            {/* Category + Stock Filter Strip */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-1">
                <BouncyButton
                  onClick={() => setFilterCat('ALL')}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold ${
                    filterCat === 'ALL'
                      ? 'bg-[#003F2F] text-[#DFAF71]'
                      : 'glass-card text-[#003F2F]'
                  }`}
                >
                  Toutes ({items.length})
                </BouncyButton>
                {sortedCategories.map((c) => (
                  <BouncyButton
                    key={c.id}
                    onClick={() => setFilterCat(c.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold ${
                      filterCat === c.id
                        ? 'bg-[#003F2F] text-[#DFAF71]'
                        : 'glass-card text-[#003F2F]'
                    }`}
                  >
                    {prettifyCategoryName(c.name)} (
                    {items.filter((i) => i.categoryId === c.id).length})
                  </BouncyButton>
                ))}
              </div>

              <div className="flex items-center gap-1.5 ml-auto">
                {(
                  [
                    ['all', 'Tous'],
                    ['bestsellers', 'Top'],
                    ['unavailable', 'Épuisés'],
                  ] as const
                ).map(([sKey, sLabel]) => (
                  <BouncyButton
                    key={sKey}
                    onClick={() => setStockFilter(sKey)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                      stockFilter === sKey
                        ? 'bg-[#DFAF71] text-[#003F2F]'
                        : 'glass-card text-[#66706B]'
                    }`}
                  >
                    {sLabel}
                  </BouncyButton>
                ))}
              </div>
            </div>

            {/* Items List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map((item, idx) => (
                <div
                  key={item.id}
                  className={`glass-card rounded-[22px] p-3 flex items-center gap-3 transition-opacity ${
                    !item.available ? 'opacity-65' : ''
                  }`}
                >
                  <div className="w-16 h-16 rounded-[16px] overflow-hidden bg-[#EFECE4] shrink-0 relative">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#66706B]">
                        Photo
                      </div>
                    )}
                    {!item.available && (
                      <span className="absolute inset-0 bg-black/55 text-white text-[9px] font-bold flex items-center justify-center uppercase">
                        Épuisé
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#003F2F]/8 text-[#003F2F] truncate max-w-[120px]">
                        {catNameMap.get(item.categoryId) || 'Sans cat.'}
                      </span>
                      <span className="text-xs font-extrabold text-[#BC7E34]">
                        {formatDT(item.price, store.currency)}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#003F2F] truncate mt-0.5">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-[#66706B] truncate">
                      {item.ingredient || item.description || 'Aucune description'}
                    </p>
                  </div>

                  {/* Quick Mobile Actions */}
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-1">
                      <BouncyButton
                        onClick={() => handleToggleBestseller(item)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          item.isBestseller
                            ? 'bg-[#DFAF71]/40 text-[#003F2F]'
                            : 'bg-[#003F2F]/6 text-[#66706B]'
                        }`}
                        title="Best-seller"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            item.isBestseller ? 'fill-[#BC7E34] text-[#BC7E34]' : ''
                          }`}
                        />
                      </BouncyButton>

                      <BouncyButton
                        onClick={() => handleToggleAvailable(item)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          item.available
                            ? 'bg-[#61CE70]/25 text-[#003F2F]'
                            : 'bg-[#6A1413]/15 text-[#6A1413]'
                        }`}
                        title={item.available ? 'Disponible' : 'Épuisé'}
                      >
                        {item.available ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </BouncyButton>

                      <BouncyButton
                        onClick={() => {
                          setIsNewItem(false);
                          setEditingItem({ ...item });
                        }}
                        className="w-8 h-8 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-sm"
                        title="Modifier"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </BouncyButton>
                    </div>

                    <div className="flex items-center gap-1">
                      <BouncyButton
                        onClick={() => handleMoveItem(item, -1)}
                        disabled={idx === 0}
                        className="w-6.5 h-6.5 rounded-full bg-[#003F2F]/6 text-[#003F2F] disabled:opacity-30 flex items-center justify-center"
                        title="Monter"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </BouncyButton>
                      <BouncyButton
                        onClick={() => handleMoveItem(item, 1)}
                        disabled={idx === filteredItems.length - 1}
                        className="w-6.5 h-6.5 rounded-full bg-[#003F2F]/6 text-[#003F2F] disabled:opacity-30 flex items-center justify-center"
                        title="Descendre"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </BouncyButton>
                      <BouncyButton
                        onClick={() => handleDuplicateItem(item)}
                        className="w-6.5 h-6.5 rounded-full bg-[#003F2F]/6 text-[#003F2F] flex items-center justify-center"
                        title="Dupliquer"
                      >
                        <Copy className="w-3 h-3" />
                      </BouncyButton>
                      <BouncyButton
                        onClick={() => handleDeleteItem(item)}
                        className="w-6.5 h-6.5 rounded-full bg-[#6A1413]/10 text-[#6A1413] flex items-center justify-center"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </BouncyButton>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORIES */}
        {tab === 'categories' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#003F2F]">
                Gestion des Catégories ({sortedCategories.length})
              </h2>
              <BouncyButton
                onClick={() => {
                  setIsNewCat(true);
                  setEditingCat({ name: '', image: '', visible: true });
                }}
                className="px-4 py-2.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold flex items-center gap-1.5 shadow-md"
              >
                <Plus className="w-4 h-4" />
                Nouvelle catégorie
              </BouncyButton>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sortedCategories.map((cat, idx) => {
                const count = items.filter((i) => i.categoryId === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className={`glass-card rounded-[22px] p-3 flex items-center gap-3 ${
                      !cat.visible ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="w-14 h-14 rounded-[16px] overflow-hidden bg-[#EFECE4] shrink-0">
                      {cat.image ? (
                        <img
                          src={cat.image}
                          alt={cat.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#003F2F]">
                          {cat.name.slice(0, 2)}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-[#003F2F] truncate">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-[#66706B]">
                        Ordre #{cat.order} · {count} articles
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <BouncyButton
                        onClick={() => handleMoveCategory(cat, -1)}
                        disabled={idx === 0}
                        className="w-8 h-8 rounded-full bg-[#003F2F]/8 text-[#003F2F] disabled:opacity-30 flex items-center justify-center"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </BouncyButton>
                      <BouncyButton
                        onClick={() => handleMoveCategory(cat, 1)}
                        disabled={idx === sortedCategories.length - 1}
                        className="w-8 h-8 rounded-full bg-[#003F2F]/8 text-[#003F2F] disabled:opacity-30 flex items-center justify-center"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </BouncyButton>
                      <BouncyButton
                        onClick={async () => {
                          await api.updateCategory(cat.id, { visible: !cat.visible });
                          await onRefreshMenu();
                        }}
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          cat.visible
                            ? 'bg-[#61CE70]/25 text-[#003F2F]'
                            : 'bg-[#6A1413]/15 text-[#6A1413]'
                        }`}
                      >
                        {cat.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </BouncyButton>
                      <BouncyButton
                        onClick={() => {
                          setIsNewCat(false);
                          setEditingCat({ ...cat });
                        }}
                        className="w-8 h-8 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </BouncyButton>
                      <BouncyButton
                        onClick={() => handleDeleteCategory(cat)}
                        className="w-8 h-8 rounded-full bg-[#6A1413]/10 text-[#6A1413] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </BouncyButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: LIVE DINE-IN ORDERS + WAITER CALLS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#003F2F]">
                Service en Salle & Commandes ({orders.length})
              </h2>
              <BouncyButton
                onClick={() => loadOrders(false)}
                className="px-4 py-2 rounded-full glass-card border border-[#003F2F]/18 text-xs font-bold text-[#003F2F] flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                Actualiser
              </BouncyButton>
            </div>

            {loadingOrders && orders.length === 0 && waiterCalls.length === 0 ? (
              <AdminSkeleton />
            ) : (
              <>
                {waiterCalls.length > 0 && (
                  <div className="glass-card rounded-[26px] p-4 space-y-3 border border-[#6A1413]/20">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#6A1413]">
                      <BellRing className="w-4 h-4 animate-bounce" />
                      Appels Serveur en direct (
                      {waiterCalls.filter((c) => c.status !== 'resolved').length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {waiterCalls.map((call) => (
                        <div
                          key={call.id}
                          className={`rounded-2xl p-3 border flex items-start justify-between gap-2 ${
                            call.status === 'pending'
                              ? 'bg-[#6A1413]/10 border-[#6A1413]/25'
                              : 'bg-white/75 border-[#003F2F]/10 opacity-75'
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-xs font-extrabold text-[#003F2F]">
                              Table {call.tableNumber} · {call.reason}
                            </div>
                            {call.note && (
                              <div className="text-[11px] text-[#6A1413] italic">« {call.note} »</div>
                            )}
                            <div className="text-[10px] text-[#66706B]">
                              {new Date(call.createdAt).toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {call.status === 'pending' && (
                              <BouncyButton
                                onClick={async () => {
                                  await api.updateWaiterCallStatus(call.id, 'resolved');
                                  await loadOrders(true);
                                }}
                                className="px-2.5 py-1 rounded-full bg-[#61CE70] text-[#003F2F] text-[10px] font-bold flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" />
                                Traité
                              </BouncyButton>
                            )}
                            <BouncyButton
                              onClick={async () => {
                                await api.deleteWaiterCall(call.id);
                                await loadOrders(true);
                              }}
                              className="w-7 h-7 rounded-full bg-[#6A1413]/10 text-[#6A1413] flex items-center justify-center"
                              aria-label="Supprimer appel"
                            >
                              <Trash2 className="w-3 h-3" />
                            </BouncyButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {orders.length === 0 ? (
                  <div className="glass-card rounded-[26px] p-10 text-center space-y-2">
                    <ClipboardList className="w-8 h-8 mx-auto text-[#BC7E34]" />
                    <p className="text-sm font-bold text-[#003F2F]">
                      Aucune commande enregistrée pour l’instant
                    </p>
                    <p className="text-xs text-[#66706B]">
                      Dès qu’un client valide son panier sur sa table, son ticket apparaît ici en direct.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="glass-card rounded-[24px] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#BC7E34]">
                          Ticket #{ord.orderNumber} ·{' '}
                          {ord.serviceMode === 'counter'
                            ? 'Comptoir'
                            : `Table ${ord.tableNumber}`}
                        </span>
                        <div className="text-[11px] text-[#66706B]">
                          {new Date(ord.createdAt).toLocaleString('fr-FR')}
                        </div>
                      </div>
                      <span className="text-lg font-extrabold text-[#003F2F]">
                        {formatDT(ord.total, store.currency)}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-[#003F2F]/90 bg-[#003F2F]/4 rounded-2xl p-3">
                      {ord.items.map((it) => (
                        <div key={it.cartKey} className="flex justify-between">
                          <span>
                            {it.quantity} × {it.name}
                            {it.extras.length > 0
                              ? ` (+${it.extras.map((e) => e.name).join(', ')})`
                              : ''}
                          </span>
                        </div>
                      ))}
                      {ord.note && (
                        <div className="pt-1 text-[11px] italic text-[#6A1413]">
                          Note : {ord.note}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex gap-1">
                        {(
                          [
                            ['pending', 'Reçue'],
                            ['preparing', 'En prép.'],
                            ['served', 'Servie'],
                          ] as const
                        ).map(([st, label]) => (
                          <BouncyButton
                            key={st}
                            onClick={async () => {
                              await api.updateOrderStatus(ord.id, st);
                              await loadOrders(true);
                            }}
                            className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold ${
                              ord.status === st
                                ? st === 'served'
                                  ? 'bg-[#61CE70] text-[#003F2F]'
                                  : 'bg-[#003F2F] text-[#DFAF71]'
                                : 'bg-[#003F2F]/6 text-[#66706B]'
                            }`}
                          >
                            {label}
                          </BouncyButton>
                        ))}
                      </div>

                      <BouncyButton
                        onClick={() => onViewOrderReceipt(ord)}
                        className="px-3 py-1.5 rounded-full bg-[#DFAF71]/35 text-[#003F2F] text-[11px] font-bold"
                      >
                        Voir reçu
                      </BouncyButton>
                    </div>
                  </div>
                ))}
              </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 4: LOYALTY / FIDELITY WALLET CONTROL */}
        {tab === 'loyalty' && (
          <div className="space-y-5 max-w-4xl mx-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#003F2F] flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#BC7E34]" />
                Gestion Carte Fidélité & Notifications ({loyaltyMembers.length} membres)
              </h2>
              <BouncyButton
                onClick={loadLoyalty}
                className="px-4 py-2 rounded-full glass-card border border-[#003F2F]/18 text-xs font-bold text-[#003F2F] flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLoyalty ? 'animate-spin' : ''}`} />
                Actualiser
              </BouncyButton>
            </div>

            {loadingLoyalty && loyaltyMembers.length === 0 ? (
              <AdminSkeleton />
            ) : null}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const saved = await api.updateLoyaltyConfig(loyaltyCfg);
                setLoyaltyCfg(saved);
                await onRefreshMenu();
                showToast('Règles fidélité enregistrées');
              }}
              className="glass-card rounded-[26px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#003F2F]">
                  Règles du Programme Fidélité
                </span>
                <label className="flex items-center gap-2 text-xs font-bold text-[#003F2F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={loyaltyCfg.enabled}
                    onChange={(e) => setLoyaltyCfg({ ...loyaltyCfg, enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#003F2F]"
                  />
                  Activé
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Nom de la carte
                  <input
                    type="text"
                    value={loyaltyCfg.cardTitle}
                    onChange={(e) => setLoyaltyCfg({ ...loyaltyCfg, cardTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Récompense (10 tampons)
                  <input
                    type="text"
                    value={loyaltyCfg.rewardTitle}
                    onChange={(e) => setLoyaltyCfg({ ...loyaltyCfg, rewardTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Points par 1 DT
                  <input
                    type="number"
                    min={1}
                    value={loyaltyCfg.pointsPerDt}
                    onChange={(e) =>
                      setLoyaltyCfg({ ...loyaltyCfg, pointsPerDt: Number(e.target.value) || 10 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Tampons requis (max 10)
                  <input
                    type="number"
                    min={4}
                    max={10}
                    value={loyaltyCfg.stampsRequired}
                    onChange={(e) =>
                      setLoyaltyCfg({
                        ...loyaltyCfg,
                        stampsRequired: Math.min(10, Math.max(4, Number(e.target.value) || 10)),
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#003F2F] sm:col-span-2">
                  Cadeau Anniversaire Automatique
                  <input
                    type="text"
                    value={loyaltyCfg.birthdayGiftTitle}
                    onChange={(e) =>
                      setLoyaltyCfg({ ...loyaltyCfg, birthdayGiftTitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>
              </div>

              <BouncyButton
                type="submit"
                className="w-full py-3 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-xs shadow-md"
              >
                Enregistrer les règles Fidélité
              </BouncyButton>
            </form>

            {/* Smart Email Marketing Funnel & Closed-App Retention Automation */}
            <div className="glass-card rounded-[26px] p-5 space-y-4 border border-[#003F2F]/12">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#BC7E34]">
                    Stratégie E-mail Marketing & Web Push
                  </span>
                  <h3 className="text-sm font-extrabold text-[#003F2F]">
                    Funnel de Rétention & Segmentation Automatique
                  </h3>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-extrabold ${
                    emailStatus.configured
                      ? 'bg-[#61CE70]/25 text-[#003F2F]'
                      : 'bg-[#DFAF71]/30 text-[#003F2F]'
                  }`}
                >
                  {emailStatus.configured
                    ? `E-mail actif : ${emailStatus.provider.toUpperCase()}`
                    : 'SMTP/Resend non configuré · Mode Push'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-2xl bg-[#003F2F] text-white p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#DFAF71] font-bold">
                    Engagés (&lt;7j)
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">{loyaltySegments.engagedCount}</div>
                </div>
                <div className="rounded-2xl bg-[#6A1413] text-white p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#DFAF71] font-bold">
                    Inactifs / Cold
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">{loyaltySegments.coldCount}</div>
                </div>
                <div className="rounded-2xl bg-[#DFAF71]/35 text-[#003F2F] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#BC7E34] font-bold">
                    Proche Cadeau
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">{loyaltySegments.nearRewardCount}</div>
                </div>
                <div className="rounded-2xl glass-panel border border-[#003F2F]/12 text-[#003F2F] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#66706B] font-bold">
                    VIP · Push Actif
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">
                    {loyaltySegments.vipCount} · {pushSubscriberCount}
                  </div>
                </div>
              </div>

              <BouncyButton
                onClick={async () => {
                  if (runningCampaigns) return;
                  setRunningCampaigns(true);
                  try {
                    const res = await api.runRetentionCampaigns(true);
                    await loadLoyalty();
                    showToast(
                      `Campagne exécutée : ${res.notificationsCreated} alertes · ${res.pushSent} push · ${res.emailsSent} e-mails`
                    );
                  } finally {
                    setRunningCampaigns(false);
                  }
                }}
                disabled={runningCampaigns}
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#003F2F] to-[#1D352B] text-[#DFAF71] font-extrabold text-xs shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {runningCampaigns
                  ? 'Exécution du funnel de rétention...'
                  : 'Lancer Campagne Auto (Cold, Proche Cadeau, VIP)'}
              </BouncyButton>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!notifTitle.trim() || !notifMessage.trim()) return;
                const res = await api.sendLoyaltyNotification({
                  memberId: notifTarget,
                  type: notifType,
                  title: notifTitle,
                  message: notifMessage,
                  sendEmail: sendNotifEmail,
                });
                setNotifTitle('');
                setNotifMessage('');
                await loadLoyalty();
                showToast(
                  `Envoyé à ${res.targetedCount ?? 1} client(s) · Push: ${res.pushSentCount ?? 0} · E-mail: ${res.emailSentCount ?? 0}`
                );
              }}
              className="glass-card rounded-[26px] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#003F2F]">
                  <Send className="w-4 h-4 text-[#BC7E34]" />
                  Diffuser une campagne Push & E-mail ciblée
                </div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#003F2F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendNotifEmail}
                    onChange={(e) => setSendNotifEmail(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#003F2F]"
                  />
                  Envoyer E-mail
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={notifTarget}
                  onChange={(e) => setNotifTarget(e.target.value)}
                  className="px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-xs font-semibold text-[#003F2F]"
                >
                  <option value="all">Tous les membres ({loyaltyMembers.length})</option>
                  <option value="engaged">Segment : Engagés ({loyaltySegments.engagedCount})</option>
                  <option value="cold">Segment : Inactifs Cold ({loyaltySegments.coldCount})</option>
                  <option value="near_reward">Segment : Proche Cadeau ({loyaltySegments.nearRewardCount})</option>
                  <option value="vip">Segment : VIP ({loyaltySegments.vipCount})</option>
                  {loyaltyMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.email})
                    </option>
                  ))}
                </select>
                <select
                  value={notifType}
                  onChange={(e) => setNotifType(e.target.value as LoyaltyNotification['type'])}
                  className="px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-xs font-semibold text-[#003F2F]"
                >
                  <option value="offer">Offre Spéciale</option>
                  <option value="streak">Rappel Visite / Rétention</option>
                  <option value="stamp">Mise à jour Fidélité</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Objet (ex: Un Espresso offert aujourd'hui sur votre 2e boisson !)"
                className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
              />
              <textarea
                rows={2}
                required
                value={notifMessage}
                onChange={(e) => setNotifMessage(e.target.value)}
                placeholder="Message envoyé en Push même app fermée + E-mail marketing Click'airouan..."
                className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
              />
              <BouncyButton
                type="submit"
                className="w-full py-3 rounded-full bg-[#6A1413] text-white font-bold text-xs shadow-md flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5 text-[#DFAF71]" />
                Diffuser campagne ({loyaltyNotifications.length} envoyées)
              </BouncyButton>
            </form>

            <div className="space-y-3">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#66706B] absolute left-4 pointer-events-none" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Rechercher membre par nom, e-mail ou N° carte..."
                  className="w-full h-11 pl-10 pr-4 rounded-full glass-card border border-[#003F2F]/22 text-sm text-[#003F2F] focus:outline-none focus:border-[#003F2F]/60"
                />
              </div>

              {loyaltyMembers.length === 0 ? (
                <div className="glass-card rounded-[24px] p-8 text-center text-xs text-[#66706B]">
                  Aucun client inscrit pour le moment. Dès qu’un client se connecte avec son Gmail
                  dans Wallet, sa fiche apparaît ici pour tamponner ses visites.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {loyaltyMembers
                    .filter((m) => {
                      const q = memberSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        m.name.toLowerCase().includes(q) ||
                        m.email.toLowerCase().includes(q) ||
                        m.cardNumber.toLowerCase().includes(q)
                      );
                    })
                    .map((m) => (
                      <div key={m.id} className="glass-card rounded-[24px] p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#003F2F] truncate">{m.name}</h3>
                            <p className="text-[11px] text-[#66706B] truncate">{m.email}</p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-bold">
                              <span className="px-2 py-0.5 rounded-full bg-[#003F2F]/8 text-[#003F2F] font-mono-receipt">
                                {m.cardNumber}
                              </span>
                              {m.birthday && (
                                <span className="px-2 py-0.5 rounded-full bg-[#6A1413]/10 text-[#6A1413] inline-flex items-center gap-1">
                                  <Cake className="w-3 h-3" />
                                  {m.birthday}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-lg font-extrabold text-[#003F2F]">
                              {m.points} pts
                            </div>
                            <div className="text-[11px] font-bold text-[#BC7E34]">
                              {m.stamps}/{loyaltyCfg.stampsRequired} tampons
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <BouncyButton
                            onClick={async () => {
                              await api.awardLoyaltyStamp({
                                memberId: m.id,
                                addStamps: 1,
                                addPoints: 25,
                              });
                              await loadLoyalty();
                              showToast(`+1 tampon ajouté pour ${m.name}`);
                            }}
                            className="flex-1 py-2 px-3 rounded-full bg-[#003F2F] text-[#DFAF71] text-[11px] font-bold"
                          >
                            +1 Tampon (+25 pts)
                          </BouncyButton>

                          {(m.freeRewardsAvailable || 0) > 0 && (
                            <BouncyButton
                              onClick={async () => {
                                await api.awardLoyaltyStamp({
                                  memberId: m.id,
                                  redeemFreeReward: true,
                                });
                                await loadLoyalty();
                                showToast(`Récompense validée pour ${m.name}`);
                              }}
                              className="py-2 px-3 rounded-full bg-[#61CE70] text-[#003F2F] text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <Gift className="w-3.5 h-3.5" />
                              Utiliser cadeau ({m.freeRewardsAvailable})
                            </BouncyButton>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: BRAND, WIFI, SOCIAL & STORE SETTINGS */}
        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="space-y-4 max-w-2xl mx-auto">
            <div className="glass-card rounded-[26px] p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#003F2F]">
                <Sparkles className="w-5 h-5 text-[#BC7E34]" />
                <h2 className="text-lg font-bold">Identité, Wi-Fi & Paramètres Café</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Nom du café
                  <input
                    type="text"
                    value={storeDraft.name}
                    onChange={(e) => setStoreDraft({ ...storeDraft, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Sous-titre / Tagline
                  <input
                    type="text"
                    value={storeDraft.tagline}
                    onChange={(e) => setStoreDraft({ ...storeDraft, tagline: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Titre Accueil (Ligne 1)
                  <input
                    type="text"
                    value={storeDraft.heroTitle}
                    onChange={(e) => setStoreDraft({ ...storeDraft, heroTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Titre Accueil (Ligne 2)
                  <input
                    type="text"
                    value={storeDraft.heroSubtitle}
                    onChange={(e) =>
                      setStoreDraft({ ...storeDraft, heroSubtitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Horaires (Résumé)
                  <input
                    type="text"
                    value={storeDraft.hours}
                    onChange={(e) => setStoreDraft({ ...storeDraft, hours: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Téléphone
                  <input
                    type="text"
                    value={storeDraft.phone}
                    onChange={(e) => setStoreDraft({ ...storeDraft, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Nombre de tables
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={storeDraft.tableCount}
                    onChange={(e) =>
                      setStoreDraft({ ...storeDraft, tableCount: Number(e.target.value) || 20 })
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Devise
                  <input
                    type="text"
                    value={storeDraft.currency}
                    onChange={(e) => setStoreDraft({ ...storeDraft, currency: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Mot de fin du reçu (Ticket)
                  <input
                    type="text"
                    value={storeDraft.receiptGreeting}
                    onChange={(e) =>
                      setStoreDraft({ ...storeDraft, receiptGreeting: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F] flex flex-col">
                  <span className="flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-[#BC7E34]" /> Nouveau Code PIN Admin
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={storeDraft.adminPin || ''}
                    onChange={(e) => setStoreDraft({ ...storeDraft, adminPin: e.target.value })}
                    placeholder="Laisser vide = inchangé"
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F] flex flex-col">
                  <span className="flex items-center gap-1">
                    <Wifi className="w-3.5 h-3.5 text-[#BC7E34]" /> Nom du Wi-Fi (SSID)
                  </span>
                  <input
                    type="text"
                    value={storeDraft.wifiSsid || ''}
                    onChange={(e) => setStoreDraft({ ...storeDraft, wifiSsid: e.target.value })}
                    placeholder="Click'airouan_Guest"
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F] flex flex-col">
                  <span className="flex items-center gap-1">
                    <Wifi className="w-3.5 h-3.5 text-[#61CE70]" /> Mot de passe Wi-Fi
                  </span>
                  <input
                    type="text"
                    value={storeDraft.wifiPassword || ''}
                    onChange={(e) =>
                      setStoreDraft({ ...storeDraft, wifiPassword: e.target.value })
                    }
                    placeholder="Kairouan2025"
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Lien Instagram
                  <input
                    type="url"
                    value={storeDraft.instagramUrl || ''}
                    onChange={(e) =>
                      setStoreDraft({ ...storeDraft, instagramUrl: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Lien Facebook
                  <input
                    type="url"
                    value={storeDraft.facebookUrl || ''}
                    onChange={(e) => setStoreDraft({ ...storeDraft, facebookUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                  />
                </label>
              </div>

              {/* 7-Day Working Hours Schedule Editor */}
              <div className="rounded-2xl bg-[#003F2F]/[0.03] border border-[#003F2F]/14 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[#003F2F]">
                  Horaires d’ouverture par jour (Menu Client)
                </div>
                <div className="space-y-1.5">
                  {(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS).map((day, dIdx) => (
                    <div key={day.key} className="grid grid-cols-[52px_1fr_1fr_auto] items-center gap-2 text-xs">
                      <span className="font-bold text-[#003F2F]">{DAY_LABELS_FR[day.key]}</span>
                      <input
                        type="text"
                        disabled={day.closed}
                        value={day.open}
                        onChange={(e) => {
                          const next = [...(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS)];
                          next[dIdx] = { ...next[dIdx], open: e.target.value };
                          setStoreDraft({ ...storeDraft, weeklyHours: next });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-[#003F2F]/22 text-xs text-[#003F2F] disabled:opacity-45 focus:outline-none focus:border-[#003F2F]/60"
                      />
                      <input
                        type="text"
                        disabled={day.closed}
                        value={day.close}
                        onChange={(e) => {
                          const next = [...(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS)];
                          next[dIdx] = { ...next[dIdx], close: e.target.value };
                          setStoreDraft({ ...storeDraft, weeklyHours: next });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-[#003F2F]/22 text-xs text-[#003F2F] disabled:opacity-45 focus:outline-none focus:border-[#003F2F]/60"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS)];
                          next[dIdx] = { ...next[dIdx], closed: !next[dIdx].closed };
                          setStoreDraft({ ...storeDraft, weeklyHours: next });
                        }}
                        className={`px-2.5 py-1.5 rounded-full text-[10px] font-bold transition-colors ${
                          day.closed
                            ? 'bg-[#6A1413] text-white'
                            : 'bg-[#61CE70]/25 text-[#003F2F]'
                        }`}
                      >
                        {day.closed ? 'Fermé' : 'Ouvert'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <label className="block space-y-1 text-xs font-semibold text-[#003F2F]">
                Note sur le ticket de caisse
                <input
                  type="text"
                  value={storeDraft.receiptFooterNote}
                  onChange={(e) =>
                    setStoreDraft({ ...storeDraft, receiptFooterNote: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                />
              </label>

              <BouncyButton
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm shadow-lg"
              >
                Enregistrer les paramètres
              </BouncyButton>
            </div>

            {/* Backup & Reset Card */}
            <div className="glass-card rounded-[26px] p-5 flex flex-col sm:flex-row gap-3 items-center justify-between">
              <BouncyButton
                type="button"
                onClick={handleExportJson}
                className="w-full sm:w-auto px-5 py-3 rounded-full glass-panel border border-[#003F2F]/20 text-xs font-bold text-[#003F2F] flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Exporter la carte (JSON)
              </BouncyButton>
              <BouncyButton
                type="button"
                onClick={handleResetMenu}
                className="w-full sm:w-auto px-5 py-3 rounded-full bg-[#6A1413]/12 text-[#6A1413] text-xs font-bold flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Réinitialiser le menu original
              </BouncyButton>
            </div>
          </form>
        )}
      </main>
      )}

      {/* MOBILE-FIRST ITEM EDITOR SHEET */}
      <AnimatePresence>
        {editingItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditingItem(null)}
            className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center sm:p-4"
          >
            <motion.form
              initial={{ y: '100%', scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: '100%', scale: 0.96 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveItem}
              className="w-full sm:max-w-lg max-h-[92dvh] bg-[#FAF9F5] rounded-t-[32px] sm:rounded-[32px] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#003F2F]/8 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#003F2F]">
                  {isNewItem ? 'Nouvel article' : 'Modifier l’article'}
                </h2>
                <BouncyButton
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="w-8 h-8 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </BouncyButton>
              </div>

              <div className="overflow-y-auto px-5 py-4 space-y-4">
                {/* Photo Upload + URL Preview */}
                <div className="flex items-center gap-4">
                  <div className="w-22 h-22 rounded-[20px] overflow-hidden bg-[#EFECE4] shrink-0 border border-[#003F2F]/10">
                    {editingItem.image ? (
                      <img
                        src={editingItem.image}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#66706B]">
                        <ImagePlus className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Photo depuis mobile</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handleImageUpload(file, (url) =>
                              setEditingItem((prev) => (prev ? { ...prev, image: url } : prev))
                            );
                          }
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={editingItem.image || ''}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, image: e.target.value })
                      }
                      placeholder="Ou URL / chemin image..."
                      className="w-full px-3 py-2 rounded-xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-xs text-[#003F2F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs font-semibold text-[#003F2F] sm:col-span-2">
                    Nom de l’article
                    <input
                      type="text"
                      required
                      value={editingItem.name || ''}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, name: e.target.value })
                      }
                      placeholder="Ex: Crêpe Dubaï"
                      className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                    Catégorie
                    <select
                      value={editingItem.categoryId || ''}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, categoryId: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm bg-white"
                    >
                      {sortedCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {prettifyCategoryName(c.name)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                    Prix ({store.currency})
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      value={editingItem.price ?? 0}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, price: Number(e.target.value) })
                      }
                      className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-semibold text-[#003F2F] sm:col-span-2">
                    Sous-titre / Description courte
                    <input
                      type="text"
                      value={editingItem.description || ''}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, description: e.target.value })
                      }
                      placeholder="Ex: Crêpes sucrées, Home made..."
                      className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-semibold text-[#003F2F] sm:col-span-2">
                    Ingrédients / Détails complets
                    <textarea
                      rows={2}
                      value={editingItem.ingredient || ''}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, ingredient: e.target.value })
                      }
                      placeholder="Ex: Nutella, kunafa, pâte pistache..."
                      className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                    />
                  </label>
                </div>

                {/* Variants Editor (S/M/L etc.) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#003F2F]">
                      Tailles / Variantes (optionnel)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const cur = editingItem.variants || [];
                        setEditingItem({
                          ...editingItem,
                          variants: [...cur, { label: cur.length === 0 ? 'S' : cur.length === 1 ? 'M' : 'L', priceDelta: 0 }],
                        });
                      }}
                      className="text-xs font-bold text-[#BC7E34]"
                    >
                      + Ajouter taille
                    </button>
                  </div>
                  {(editingItem.variants || []).map((v: ItemVariant, vIdx: number) => (
                    <div key={vIdx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={v.label}
                        onChange={(e) => {
                          const next = [...(editingItem.variants || [])];
                          next[vIdx] = { ...next[vIdx], label: e.target.value };
                          setEditingItem({ ...editingItem, variants: next });
                        }}
                        placeholder="Taille (ex: M)"
                        className="flex-1 px-3 py-2 rounded-xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-xs"
                      />
                      <input
                        type="number"
                        step="0.5"
                        value={v.priceDelta}
                        onChange={(e) => {
                          const next = [...(editingItem.variants || [])];
                          next[vIdx] = { ...next[vIdx], priceDelta: Number(e.target.value) };
                          setEditingItem({ ...editingItem, variants: next });
                        }}
                        placeholder="+DT"
                        className="w-24 px-3 py-2 rounded-xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = (editingItem.variants || []).filter((_, i) => i !== vIdx);
                          setEditingItem({ ...editingItem, variants: next });
                        }}
                        className="w-8 h-8 rounded-full bg-[#6A1413]/10 text-[#6A1413] flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Status Toggles */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {(
                    [
                      ['available', 'Disponible'],
                      ['isBestseller', 'Best-seller'],
                      ['isNew', 'Nouveau'],
                    ] as const
                  ).map(([field, label]) => {
                    const active = Boolean(editingItem[field]);
                    return (
                      <BouncyButton
                        key={field}
                        type="button"
                        onClick={() =>
                          setEditingItem({ ...editingItem, [field]: !active })
                        }
                        className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#003F2F] text-[#DFAF71]'
                            : 'glass-card text-[#66706B]'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 text-[#61CE70]" />}
                        {label}
                      </BouncyButton>
                    );
                  })}
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#003F2F]/8 flex items-center gap-2.5 safe-pb">
                {!isNewItem && editingItem.id && (
                  <BouncyButton
                    type="button"
                    onClick={() => handleDeleteItem(editingItem as MenuItem)}
                    className="w-11 h-11 rounded-full bg-[#6A1413]/12 text-[#6A1413] flex items-center justify-center shrink-0"
                  >
                    <Trash2 className="w-4.5 h-4.5" />
                  </BouncyButton>
                )}
                <BouncyButton
                  type="submit"
                  disabled={savingItem}
                  className="flex-1 h-11.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm shadow-lg"
                >
                  {savingItem ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </BouncyButton>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CATEGORY EDITOR SHEET */}
      <AnimatePresence>
        {editingCat && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditingCat(null)}
            className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center sm:p-4"
          >
            <motion.form
              initial={{ y: '100%', scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: '100%', scale: 0.96 }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveCategory}
              className="w-full sm:max-w-md bg-[#FAF9F5] rounded-t-[30px] sm:rounded-[30px] p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#003F2F]">
                  {isNewCat ? 'Nouvelle catégorie' : 'Modifier catégorie'}
                </h3>
                <BouncyButton
                  type="button"
                  onClick={() => setEditingCat(null)}
                  className="w-8 h-8 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </BouncyButton>
              </div>

              <label className="block space-y-1 text-xs font-semibold text-[#003F2F]">
                Nom
                <input
                  type="text"
                  required
                  value={editingCat.name || ''}
                  onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                />
              </label>

              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#EFECE4] shrink-0">
                  {editingCat.image && (
                    <img src={editingCat.image} alt="" className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choisir photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleImageUpload(file, (url) =>
                            setEditingCat((prev) => (prev ? { ...prev, image: url } : prev))
                          );
                        }
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={editingCat.image || ''}
                    onChange={(e) => setEditingCat({ ...editingCat, image: e.target.value })}
                    placeholder="Chemin ou URL image..."
                    className="w-full px-3 py-1.5 rounded-xl glass-card border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-xs"
                  />
                </div>
              </div>

              <BouncyButton
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm"
              >
                Enregistrer
              </BouncyButton>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
