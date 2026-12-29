import React from 'react';
import { motion } from 'framer-motion';
import {
  BellRing,
  ChevronRight,
  Clock,
  CreditCard,
  Globe,
  Heart,
  Menu,
  Plus,
  Search,
  Sparkles,
  Star,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import type {
  CartItem,
  Category,
  LoyaltyMember,
  MenuItem,
  OrderRecord,
  StoreConfig,
} from '../types';
import { BouncyButton, SPRING_BOUNCY, formatDT, prettifyCategoryName } from './Bouncy';
import { ShimmerImage } from './Skeletons';

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.5-1.5h1.7V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.5v3h2.8v8h3.2z" />
  </svg>
);

interface HomeViewProps {
  store: StoreConfig;
  categories: Category[];
  items: MenuItem[];
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  cart: CartItem[];
  favorites: Set<string>;
  loyaltyMember?: LoyaltyMember | null;
  unreadNotifications?: number;
  justAwardedStamp?: boolean;
  activeOrder?: OrderRecord | null;
  onToggleFavorite: (id: string) => void;
  onSelectItem: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem) => void;
  onGoToBrowse: (categoryId?: string, focusSearch?: boolean) => void;
  onOpenTablePicker: () => void;
  onOpenDrawer: () => void;
  onOpenWifi: () => void;
  onOpenWaiterCall: () => void;
  onOpenWallet: () => void;
  onOpenTracking?: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  store,
  categories,
  items,
  tableNumber,
  serviceMode,
  cart,
  favorites,
  loyaltyMember,
  unreadNotifications = 0,
  justAwardedStamp = false,
  activeOrder,
  onToggleFavorite,
  onSelectItem,
  onQuickAdd,
  onGoToBrowse,
  onOpenTablePicker,
  onOpenDrawer,
  onOpenWifi,
  onOpenWaiterCall,
  onOpenWallet,
  onOpenTracking,
}) => {
  const visibleCategories = categories.filter((c) => c.visible);
  const availableItems = items.filter((i) => i.available);

  const featuredPicks = availableItems.filter((i) => i.isBestseller || i.isNew).slice(0, 10);
  const picks = featuredPicks.length >= 4 ? featuredPicks : availableItems.slice(0, 8);
  const popularGrid = availableItems.slice(0, 8);

  const quickCircleCats = visibleCategories.slice(0, 3);
  const remainingCatsCount = Math.max(0, visibleCategories.length - 3);

  const getCartQty = (itemId: string) =>
    cart.filter((c) => c.itemId === itemId).reduce((sum, c) => sum + c.quantity, 0);

  const fbUrl = store.facebookUrl || 'https://www.facebook.com/profile.php?id=61553492957028';
  const igUrl = store.instagramUrl || 'https://www.instagram.com/clickairouanstore/';
  const webUrl = store.websiteUrl || 'https://clickairouan.com';

  return (
    <motion.div
      key="home-view"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="pb-32"
    >
      {/* Top Frosted Header (Social links + Brand Logo + Quick Search & Drawer) */}
      <header className="sticky top-0 z-30 glass-panel border-b border-[#003F2F]/6 px-4 sm:px-6 lg:px-10 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BouncyButton
              onClick={() => onGoToBrowse('ALL')}
              className="flex items-center gap-2 text-left shrink-0"
              aria-label="Accueil Clickairouan"
            >
              <img
                src={store.logoUrl || '/images/brand/clickairouan-logo-horizontal.png'}
                alt={store.name}
                className="h-8 sm:h-10 w-auto object-contain drop-shadow-xs"
              />
            </BouncyButton>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#003F2F]/8 px-3 py-1 text-xs font-medium text-[#003F2F]">
              <Clock className="w-3.5 h-3.5 text-[#BC7E34]" />
              {store.hours} • Sur place
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Click'airouan Official Social Links in Top Navbar */}
            <a
              href={igUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F] hover:text-[#6A1413] hover:scale-105 active:scale-90 transition-all"
              aria-label="Instagram Click’airouan"
              title="Instagram @clickairouanstore"
            >
              <InstagramIcon />
            </a>
            <a
              href={fbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F] hover:text-[#1877F2] hover:scale-105 active:scale-90 transition-all"
              aria-label="Facebook Click’airouan"
              title="Page Facebook Click’airouan"
            >
              <FacebookIcon />
            </a>
            <a
              href={webUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex w-9 h-9 rounded-full glass-card items-center justify-center text-[#003F2F] hover:text-[#BC7E34] hover:scale-105 active:scale-90 transition-all"
              aria-label="Site web clickairouan.com"
              title="Boutique clickairouan.com"
            >
              <Globe className="w-4 h-4" />
            </a>

            <BouncyButton
              onClick={() => onGoToBrowse('ALL', true)}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F] hover:bg-white transition-colors"
              aria-label="Rechercher"
            >
              <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </BouncyButton>
            <BouncyButton
              onClick={onOpenDrawer}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F] hover:bg-white transition-colors"
              aria-label="Menu & Services"
            >
              <Menu className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </BouncyButton>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 sm:pt-5 space-y-6 sm:space-y-7">
        {/* Live Active Order Tracker Banner if customer placed an order */}
        {activeOrder && onOpenTracking && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_BOUNCY}
          >
            <BouncyButton
              onClick={onOpenTracking}
              className="w-full rounded-[24px] bg-gradient-to-r from-[#003F2F] via-[#0B533F] to-[#1D352B] text-white p-3.5 px-4 flex items-center justify-between gap-3 shadow-lg shadow-[#003F2F]/20"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#61CE70] animate-ping shrink-0" />
                <div className="text-left min-w-0">
                  <div className="text-xs font-extrabold text-[#DFAF71] truncate">
                    Commande #{activeOrder.orderNumber} ·{' '}
                    {activeOrder.status === 'served'
                      ? 'Prête / Servie ✓'
                      : activeOrder.status === 'preparing'
                      ? 'Préparation en cours…'
                      : 'Reçue au comptoir'}
                  </div>
                  <div className="text-[11px] text-white/80">
                    Appuyez pour suivre la préparation en direct
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4.5 h-4.5 text-[#DFAF71] shrink-0" />
            </BouncyButton>
          </motion.div>
        )}

        {/* Quick In-Cafe Smart Strip: Animated Fidelity Wallet + Wi-Fi Reveal + Call Waiter */}
        <section className="grid grid-cols-3 gap-2.5">
          <BouncyButton
            onClick={onOpenWallet}
            className="relative glass-card rounded-[22px] p-2.5 sm:p-3 flex items-center gap-2.5 text-left border border-[#DFAF71]/40 overflow-hidden"
          >
            <motion.div
              animate={
                justAwardedStamp
                  ? { scale: [1, 1.35, 0.92, 1.15, 1], rotate: [0, -14, 14, -6, 0] }
                  : { rotate: [0, -3, 3, 0] }
              }
              transition={
                justAwardedStamp
                  ? { duration: 0.85 }
                  : { repeat: Infinity, repeatDelay: 4.5, duration: 1.4 }
              }
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#003F2F] via-[#2B3D2F] to-[#BC7E34] text-[#DFAF71] flex items-center justify-center shadow-md shrink-0 relative"
            >
              <CreditCard className="w-4.5 h-4.5" />
              {(unreadNotifications > 0 || justAwardedStamp) && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#61CE70] border border-white animate-pulse" />
              )}
            </motion.div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-extrabold text-[#003F2F] truncate">
                Fidélité
              </div>
              <div className="text-[9.5px] sm:text-[10px] font-semibold text-[#BC7E34] truncate">
                {loyaltyMember ? `${loyaltyMember.stamps}/10 ★ · ${loyaltyMember.points}p` : 'Club Pass'}
              </div>
            </div>
          </BouncyButton>

          <BouncyButton
            onClick={onOpenWifi}
            className="glass-card rounded-[22px] p-2.5 sm:p-3 flex items-center gap-2 text-left border border-[#003F2F]/8"
          >
            <div className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-xl bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center shrink-0">
              <Wifi className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-extrabold text-[#003F2F] truncate">
                Wi-Fi
              </div>
              <div className="text-[9.5px] sm:text-[10px] font-medium text-[#66706B] truncate">
                Afficher QR
              </div>
            </div>
          </BouncyButton>

          <BouncyButton
            onClick={onOpenWaiterCall}
            className="glass-card rounded-[22px] p-2.5 sm:p-3 flex items-center gap-2.5 text-left border border-[#6A1413]/15"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#6A1413]/12 text-[#6A1413] flex items-center justify-center shrink-0">
              <BellRing className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-extrabold text-[#6A1413] truncate">
                Serveur
              </div>
              <div className="text-[10px] font-medium text-[#66706B] truncate">
                Table {tableNumber}
              </div>
            </div>
          </BouncyButton>
        </section>

        {/* Hero Greeting + Stat Row (Clone of Screenshot 2 top hero) */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#AD6B42]">
                <Sparkles className="w-3.5 h-3.5 text-[#DFAF71]" />
                {store.tagline}
              </div>
              <h1 className="text-[28px] sm:text-4xl font-bold tracking-tight text-[#003F2F] leading-[1.12]">
                {store.heroTitle}
                <span className="block font-normal text-[#3D5A40]/85">{store.heroSubtitle}</span>
              </h1>
            </div>

            {/* Desktop subtle quick action */}
            <div className="hidden md:flex items-center gap-2.5">
              <BouncyButton
                onClick={onOpenTablePicker}
                className="px-4 py-2.5 rounded-full glass-card text-sm font-medium text-[#003F2F] flex items-center gap-2"
              >
                <UtensilsCrossed className="w-4 h-4 text-[#BC7E34]" />
                {serviceMode === 'counter' ? 'Retrait au comptoir' : `Table N° ${tableNumber}`}
              </BouncyButton>
              <BouncyButton
                onClick={() => onGoToBrowse('ALL')}
                className="px-5 py-2.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-sm font-semibold shadow-lg shadow-[#003F2F]/20 flex items-center gap-1.5"
              >
                Toute la carte ({availableItems.length})
                <ChevronRight className="w-4 h-4" />
              </BouncyButton>
            </div>
          </div>

          {/* Exact Screenshot 2 Metric + Overlapping Category Stack Bar */}
          <div className="flex items-center justify-between gap-4 pt-1">
            {/* Left: Large Display Table / Service Stat + Vertical Gold Pill */}
            <BouncyButton
              onClick={onOpenTablePicker}
              className="flex items-center gap-2.5 group text-left rounded-2xl pr-3 py-1 transition-colors"
            >
              <span className="text-[44px] sm:text-5xl font-bold tracking-tighter text-[#003F2F] leading-none">
                {serviceMode === 'counter' ? 'C·P' : tableNumber}
              </span>
              <span
                className="inline-flex items-center justify-center rounded-full bg-[#DFAF71] text-[#003F2F] text-[10px] font-bold uppercase tracking-wider px-1.5 py-2.5 shadow-sm"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                {serviceMode === 'counter' ? 'Comptoir' : 'Table'}
              </span>
              <div className="hidden xs:flex flex-col pl-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#003F2F]/55">
                  Service sur place
                </span>
                <span className="text-xs font-semibold text-[#003F2F] underline decoration-[#DFAF71] decoration-2 underline-offset-4">
                  Changer de table
                </span>
              </div>
            </BouncyButton>

            {/* Right: Overlapping Circular Category Avatars */}
            <BouncyButton
              onClick={() => onGoToBrowse('ALL')}
              className="flex flex-col items-end gap-1.5"
            >
              <span className="text-[11px] font-medium text-[#66706B]">
                Explorer la carte
              </span>
              <div className="flex items-center -space-x-2.5">
                {quickCircleCats.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="w-10 h-10 rounded-full border-2 border-[#F6F5F0] overflow-hidden shadow-sm bg-[#EADFD0] relative"
                    style={{ zIndex: 10 - idx }}
                  >
                    {cat.image ? (
                      <ShimmerImage
                        src={cat.image}
                        alt={cat.name}
                        wrapperClassName="w-full h-full"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#003F2F]">
                        {cat.name.slice(0, 2)}
                      </div>
                    )}
                  </div>
                ))}
                {remainingCatsCount > 0 && (
                  <div className="w-10 h-10 rounded-full border-2 border-[#F6F5F0] bg-[#003F2F] text-[#DFAF71] flex items-center justify-center text-xs font-bold shadow-md z-0">
                    +{remainingCatsCount}
                  </div>
                )}
              </div>
            </BouncyButton>
          </div>
        </section>

        {/* Tonight's Picks / Sélection du moment Horizontal Carousel (Screenshot 2 exact card layout) */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-[#003F2F]">Sélection du moment</h2>
            <BouncyButton
              onClick={() => onGoToBrowse('ALL')}
              className="text-xs sm:text-sm font-medium text-[#66706B] hover:text-[#003F2F] flex items-center gap-0.5"
            >
              Voir tout
              <ChevronRight className="w-4 h-4" />
            </BouncyButton>
          </div>

          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 snap-x snap-mandatory">
            {picks.map((item) => {
              const qty = getCartQty(item.id);
              const subtitle = item.ingredient || item.description || 'Préparé sur place';
              return (
                <motion.div
                  key={item.id}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_BOUNCY}
                  onClick={() => onSelectItem(item)}
                  className="snap-start shrink-0 w-[268px] sm:w-[295px] glass-card rounded-[26px] p-3.5 flex items-stretch justify-between gap-2.5 cursor-pointer relative overflow-hidden group"
                >
                  {/* Left Info Column */}
                  <div className="flex flex-col justify-between flex-1 min-w-0 py-0.5">
                    <div className="space-y-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                          item.isBestseller
                            ? 'bg-[#DFAF71]/35 text-[#003F2F]'
                            : 'bg-[#61CE70]/25 text-[#003F2F]'
                        }`}
                      >
                        {item.isBestseller ? 'Best-seller' : 'Nouveau'}
                      </span>
                      <h3 className="text-[17px] font-bold text-[#003F2F] leading-tight line-clamp-2">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-[#66706B] line-clamp-2 leading-snug">
                        {subtitle}
                      </p>
                    </div>

                    <div className="pt-2 space-y-1">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-[#003F2F]/80">
                        <Star className="w-3 h-3 fill-[#DFAF71] text-[#DFAF71]" />
                        <span>{item.rating.toFixed(1)}</span>
                      </div>
                      <div className="text-[15px] font-extrabold text-[#003F2F]">
                        {formatDT(item.price, store.currency)}
                      </div>
                    </div>
                  </div>

                  {/* Right Image + Floating + Button */}
                  <div className="relative w-[112px] sm:w-[122px] shrink-0 flex items-center justify-center">
                    <div className="w-full h-[132px] rounded-[20px] overflow-hidden bg-[#EFECE4] shadow-inner">
                      {item.image && (
                        <ShimmerImage
                          src={item.image}
                          alt={item.name}
                          wrapperClassName="w-full h-full"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      )}
                    </div>
                    <BouncyButton
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="absolute -bottom-1 -right-1 w-10 h-10 rounded-full bg-[#003F2F] text-[#DFAF71] shadow-lg shadow-[#003F2F]/30 flex items-center justify-center border-2 border-white"
                      aria-label={`Ajouter ${item.name}`}
                    >
                      {qty > 0 ? (
                        <span className="text-xs font-extrabold text-white">{qty}</span>
                      ) : (
                        <Plus className="w-5 h-5 stroke-[2.5]" />
                      )}
                    </BouncyButton>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Categories Horizontal Visual Strip */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-[#003F2F]">Catégories</h2>
            <span className="text-xs font-medium text-[#66706B]">
              {visibleCategories.length} univers
            </span>
          </div>

          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            {visibleCategories.map((cat) => {
              const count = availableItems.filter((i) => i.categoryId === cat.id).length;
              return (
                <BouncyButton
                  key={cat.id}
                  onClick={() => onGoToBrowse(cat.id)}
                  className="shrink-0 glass-card rounded-[22px] p-2 pr-3.5 flex items-center gap-2.5 text-left hover:border-[#003F2F]/20"
                >
                  <div className="w-11 h-11 rounded-[15px] overflow-hidden bg-[#ECE8DD] shrink-0">
                    {cat.image ? (
                      <ShimmerImage
                        src={cat.image}
                        alt={cat.name}
                        wrapperClassName="w-full h-full"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#003F2F]">
                        {cat.name.slice(0, 2)}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#003F2F] whitespace-nowrap">
                      {prettifyCategoryName(cat.name)}
                    </div>
                    <div className="text-[11px] text-[#66706B]">{count} choix</div>
                  </div>
                </BouncyButton>
              );
            })}
          </div>
        </section>

        {/* Popular Preview Grid (Leads smoothly into BrowseView) */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-[#003F2F]">Les plus demandés</h2>
            <BouncyButton
              onClick={() => onGoToBrowse('ALL')}
              className="text-xs sm:text-sm font-semibold text-[#003F2F] flex items-center gap-1"
            >
              Toute la carte
              <ChevronRight className="w-4 h-4" />
            </BouncyButton>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {popularGrid.map((item) => {
              const isFav = favorites.has(item.id);
              const qty = getCartQty(item.id);
              return (
                <motion.div
                  key={item.id}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_BOUNCY}
                  onClick={() => onSelectItem(item)}
                  className="glass-card rounded-[24px] p-2.5 flex flex-col justify-between cursor-pointer group"
                >
                  <div className="relative aspect-square rounded-[18px] overflow-hidden bg-[#F1EFE9] mb-2.5">
                    {item.image && (
                      <ShimmerImage
                        src={item.image}
                        alt={item.name}
                        wrapperClassName="w-full h-full"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}
                    <BouncyButton
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full glass-panel flex items-center justify-center shadow-sm"
                      aria-label="Favori"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 transition-colors ${
                          isFav ? 'fill-[#6A1413] text-[#6A1413]' : 'text-[#003F2F]/70'
                        }`}
                      />
                    </BouncyButton>
                  </div>

                  <div className="px-1 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <h3 className="text-[14px] font-bold text-[#003F2F] leading-snug line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-[#66706B] line-clamp-1">
                        {item.ingredient || item.description || 'Click’airouan'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[14px] font-extrabold text-[#003F2F]">
                        {formatDT(item.price, store.currency)}
                      </span>
                      <BouncyButton
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickAdd(item);
                        }}
                        className="w-8 h-8 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-md shadow-[#003F2F]/20"
                        aria-label={`Ajouter ${item.name}`}
                      >
                        {qty > 0 ? (
                          <span className="text-[11px] font-bold text-white">{qty}</span>
                        ) : (
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                        )}
                      </BouncyButton>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="pt-2 flex justify-center">
            <BouncyButton
              onClick={() => onGoToBrowse('ALL')}
              className="w-full sm:w-auto px-8 py-4 rounded-full bg-[#003F2F] text-white font-semibold text-sm shadow-xl shadow-[#003F2F]/20 flex items-center justify-center gap-2"
            >
              <span>Découvrir les {availableItems.length} articles du menu</span>
              <span className="w-6 h-6 rounded-full bg-[#DFAF71] text-[#003F2F] flex items-center justify-center">
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </span>
            </BouncyButton>
          </div>
        </section>

        {/* Social & Developer Footer Credit */}
        <footer className="pt-4 pb-2 flex flex-col items-center gap-2 text-center">
          <div className="flex items-center gap-3 text-xs text-[#66706B]">
            <a
              href={igUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#003F2F] hover:text-[#BC7E34] transition-colors"
            >
              Instagram
            </a>
            <span>·</span>
            <a
              href={fbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#003F2F] hover:text-[#BC7E34] transition-colors"
            >
              Facebook
            </a>
            <span>·</span>
            <a
              href={webUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#003F2F] hover:text-[#BC7E34] transition-colors"
            >
              clickairouan.com
            </a>
          </div>
          <p className="text-[11px] text-[#66706B]/85">
            Conçu & développé par{' '}
            <a
              href={store.developerUrl || 'https://aziz-tounsi.github.io/'}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#003F2F] underline decoration-[#DFAF71] underline-offset-4 hover:text-[#BC7E34]"
            >
              {store.developerName || 'Aziz Tounsi'}
            </a>
          </p>
        </footer>
      </main>
    </motion.div>
  );
};

