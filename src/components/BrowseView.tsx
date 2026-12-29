import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { AppLang, CartItem, Category, MenuItem, StoreConfig } from '../types';
import { AnimatedHeart, BackButton, BouncyButton, RollingNumber, SPRING_BOUNCY, formatDT } from './Bouncy';
import { ShimmerImage } from './Skeletons';
import { isAndroidDevice } from '../utils/haptics';
import {
  localizeCategoryName,
  localizeCurrency,
  localizeItemSubtitle,
  useT,
} from '../i18n';

interface BrowseViewProps {
  store: StoreConfig;
  lang: AppLang;
  categories: Category[];
  items: MenuItem[];
  activeCategoryId: string;
  onChangeCategory: (id: string) => void;
  focusSearchTrigger: number;
  cart: CartItem[];
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
  onSelectItem: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem) => void;
  onQuickDecrement: (itemId: string) => void;
  onBackHome: () => void;
  onOpenCart: () => void;
}

type SortMode = 'default' | 'price-asc' | 'price-desc' | 'bestsellers' | 'favorites';

export const BrowseView: React.FC<BrowseViewProps> = ({
  store,
  lang,
  categories,
  items,
  activeCategoryId,
  onChangeCategory,
  focusSearchTrigger,
  cart,
  favorites,
  onToggleFavorite,
  onSelectItem,
  onQuickAdd,
  onQuickDecrement,
  onBackHome,
  onOpenCart,
}) => {
  const t = useT(lang);
  const displayCurrency = localizeCurrency(store.currency, lang);
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [showFilters, setShowFilters] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSearchTrigger > 0) {
      setTimeout(() => searchInputRef.current?.focus(), 180);
    }
  }, [focusSearchTrigger]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [categories]
  );

  const totalCartCount = cart.reduce((sum, c) => sum + c.quantity, 0);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = items.filter((item) => item.available);

    if (activeCategoryId !== 'ALL') {
      list = list.filter((item) => item.categoryId === activeCategoryId);
    }

    if (q) {
      list = list.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.ingredient.toLowerCase().includes(q)
      );
    }

    if (sortMode === 'bestsellers') {
      list = list.filter((i) => i.isBestseller || i.isNew);
    } else if (sortMode === 'favorites') {
      list = list.filter((i) => favorites.has(i.id));
    } else if (sortMode === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortMode === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    }

    return list;
  }, [items, activeCategoryId, search, sortMode, favorites]);

  const activeCategoryObj = visibleCategories.find((c) => c.id === activeCategoryId);
  const headerTitle =
    activeCategoryId === 'ALL'
      ? t.browseTitle
      : activeCategoryObj
      ? localizeCategoryName(activeCategoryObj, lang)
      : t.navMenu;

  const getCartQty = (itemId: string) =>
    cart.filter((c) => c.itemId === itemId).reduce((sum, c) => sum + c.quantity, 0);

  const catMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, localizeCategoryName(c, lang)));
    return map;
  }, [categories, lang]);

  const filterChips: [SortMode, string][] = [
    ['default', t.sortAll],
    ['bestsellers', t.sortBestseller],
    ['favorites', `${lang === 'ar' ? 'المفضلة' : lang === 'en' ? 'Favorites' : 'Favoris'} (${favorites.size})`],
    ['price-asc', t.sortPriceAsc],
    ['price-desc', lang === 'ar' ? 'الأغلى سعراً' : lang === 'en' ? 'Price high-low' : 'Prix décroissant'],
  ];

  return (
    <motion.div
      key="browse-view"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="pb-28"
    >
      {/* Clean Sticky Frosted Header */}
      <header className="sticky top-0 z-30 glass-panel border-b border-[#003F2F]/6 px-4 sm:px-6 lg:px-10 pt-3.5 pb-3">
        <div className="max-w-7xl mx-auto space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BackButton
                onClick={onBackHome}
                className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F] shrink-0"
                aria-label={t.backLabel}
              />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#AD6B42]">
                  {store.name}
                </div>
                <h1 className="text-xl sm:text-3xl font-bold text-[#003F2F] tracking-tight truncate leading-tight">
                  {headerTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <BouncyButton
                onClick={() => setSortMode((s) => (s === 'favorites' ? 'default' : 'favorites'))}
                className={`h-9 px-3 rounded-full glass-card flex items-center gap-1.5 text-xs font-bold transition-colors ${
                  sortMode === 'favorites' ? 'bg-[#6A1413] text-white' : 'text-[#6A1413]'
                }`}
                aria-label="Favorites"
              >
                <AnimatedHeart
                  active={sortMode === 'favorites'}
                  className="w-3.5 h-3.5"
                  activeClassName="fill-white text-white"
                  inactiveClassName="fill-[#6A1413] text-[#6A1413]"
                />
                <RollingNumber value={favorites.size} />
              </BouncyButton>

              <BouncyButton
                onClick={onOpenCart}
                className="relative w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
                aria-label={t.navCart}
              >
                <ShoppingBag className="w-4 h-4" />
                <AnimatePresence>
                  {totalCartCount > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      transition={SPRING_BOUNCY}
                      className="absolute -top-1 -end-1 min-w-4.5 h-4.5 px-1 rounded-full bg-[#003F2F] text-[#DFAF71] text-[9px] font-bold flex items-center justify-center border-2 border-white shadow-sm"
                    >
                      <RollingNumber value={totalCartCount} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </BouncyButton>
            </div>
          </div>

          {/* Search Pill + Animated Filter Button */}
          <div className="flex items-center gap-2.5">
            <div className="flex-1 relative flex items-center">
              <motion.span
                animate={{ scale: searchFocused ? 1.15 : 1, rotate: searchFocused ? -8 : 0 }}
                transition={SPRING_BOUNCY}
                className="absolute start-4 pointer-events-none flex items-center justify-center text-[#66706B]"
              >
                <Search className="w-4.5 h-4.5" />
              </motion.span>
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full h-11 ps-11 pe-10 rounded-full glass-card text-sm text-[#003F2F] placeholder:text-[#66706B]/75 border border-[#003F2F]/15 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute end-3 w-6 h-6 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
                  aria-label={t.closeLabel}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <BouncyButton
              onClick={() => setShowFilters((s) => !s)}
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 shadow-md transition-colors ${
                showFilters || sortMode !== 'default'
                  ? 'bg-[#DFAF71] text-[#003F2F]'
                  : 'bg-[#003F2F] text-white'
              }`}
              aria-label={t.filtersBtn}
              aria-expanded={showFilters}
            >
              <motion.span
                animate={{ rotate: showFilters ? 90 : 0 }}
                transition={SPRING_BOUNCY}
                className="flex items-center justify-center"
              >
                <SlidersHorizontal className="w-4.5 h-4.5" />
              </motion.span>
            </BouncyButton>
          </div>

          {/* Choreographed Blur-To-Sharp Swap: Categories <-> Staggered Filter Pills */}
          <div className="min-h-[42px] flex items-center overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              {showFilters ? (
                <motion.div
                  key="filter-pills-stage"
                  initial={isAndroidDevice() ? { opacity: 0, y: 4 } : { opacity: 0, filter: 'blur(8px)', y: 4 }}
                  animate={isAndroidDevice() ? { opacity: 1, y: 0 } : { opacity: 1, filter: 'blur(0px)', y: 0 }}
                  exit={isAndroidDevice() ? { opacity: 0, y: -4 } : { opacity: 0, filter: 'blur(10px)', y: -4 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 w-full"
                >
                  {filterChips.map(([mode, label], idx) => (
                    <motion.div
                      key={mode}
                      initial={
                        isAndroidDevice()
                          ? { opacity: 0, scale: 0.86, y: 8 }
                          : { opacity: 0, scale: 0.86, y: 8, filter: 'blur(10px)' }
                      }
                      animate={{
                        opacity: 1,
                        scale: 1,
                        y: 0,
                        ...(isAndroidDevice() ? {} : { filter: 'blur(0px)' }),
                        transition: {
                          delay: idx * 0.045,
                          duration: 0.26,
                          ease: [0.22, 1, 0.36, 1],
                        },
                      }}
                      exit={{
                        opacity: 0,
                        scale: 0.88,
                        ...(isAndroidDevice() ? {} : { filter: 'blur(8px)' }),
                        transition: { delay: idx * 0.02, duration: 0.14 },
                      }}
                      className="shrink-0"
                    >
                      <BouncyButton
                        onClick={() => setSortMode(mode)}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                          sortMode === mode
                            ? 'bg-[#003F2F] text-[#DFAF71] shadow-md'
                            : 'glass-card text-[#003F2F]'
                        }`}
                      >
                        {label}
                      </BouncyButton>
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key="category-pills-stage"
                  initial={isAndroidDevice() ? { opacity: 0, y: -4 } : { opacity: 0, filter: 'blur(10px)', y: -4 }}
                  animate={isAndroidDevice() ? { opacity: 1, y: 0 } : { opacity: 1, filter: 'blur(0px)', y: 0 }}
                  exit={isAndroidDevice() ? { opacity: 0, y: 4 } : { opacity: 0, filter: 'blur(10px)', y: 4 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 w-full"
                >
                  <BouncyButton
                    onClick={() => onChangeCategory('ALL')}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all ${
                      activeCategoryId === 'ALL'
                        ? 'bg-[#003F2F] text-[#DFAF71] shadow-md shadow-[#003F2F]/20'
                        : 'glass-card text-[#003F2F] hover:bg-white'
                    }`}
                  >
                    {t.allCategories} ({items.filter((i) => i.available).length})
                  </BouncyButton>
                  {visibleCategories.map((cat) => {
                    const active = activeCategoryId === cat.id;
                    const catName = localizeCategoryName(cat, lang);
                    return (
                      <BouncyButton
                        key={cat.id}
                        onClick={() => onChangeCategory(cat.id)}
                        className={`shrink-0 ps-1.5 pe-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
                          active
                            ? 'bg-[#003F2F] text-[#DFAF71] shadow-md shadow-[#003F2F]/20'
                            : 'glass-card text-[#003F2F] hover:bg-white'
                        }`}
                      >
                        {cat.image && (
                          <ShimmerImage
                            src={cat.image}
                            alt=""
                            wrapperClassName="w-6 h-6 rounded-full bg-[#EFECE4] shrink-0"
                            className="w-full h-full rounded-full object-cover"
                          />
                        )}
                        <span className="whitespace-nowrap">{catName}</span>
                      </BouncyButton>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Main Responsive Product Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-[#003F2F]">
              {search ? `« ${search} »` : headerTitle}
            </h2>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#003F2F]/8 text-[#003F2F]">
              {filteredItems.length}
            </span>
          </div>
          {activeCategoryId !== 'ALL' && (
            <BouncyButton
              onClick={() => onChangeCategory('ALL')}
              className="text-xs font-medium text-[#66706B] hover:text-[#003F2F]"
            >
              {t.clearFilters}
            </BouncyButton>
          )}
        </div>

        {filteredItems.length === 0 ? (
          <div className="glass-card rounded-[28px] p-10 text-center space-y-3 my-6">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#DFAF71]/25 flex items-center justify-center text-[#003F2F]">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-[#003F2F]">{t.emptyBrowseTitle}</h3>
            <p className="text-sm text-[#66706B]">{t.emptyBrowseHint}</p>
            <BouncyButton
              onClick={() => {
                setSearch('');
                setSortMode('default');
                onChangeCategory('ALL');
              }}
              className="px-5 py-2.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold"
            >
              {t.clearFilters}
            </BouncyButton>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
            {filteredItems.map((item) => {
              const isFav = favorites.has(item.id);
              const qty = getCartQty(item.id);
              const subtitle =
                localizeItemSubtitle(item, lang) || catMap.get(item.categoryId) || '';
              return (
                <motion.div
                  key={item.id}
                  layout={!isAndroidDevice() && filteredItems.length <= 30 ? 'position' : false}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_BOUNCY}
                  onClick={() => onSelectItem(item)}
                  className="ck-perf-grid-card glass-card rounded-[24px] p-2.5 flex flex-col justify-between cursor-pointer group"
                >
                  <div className="relative aspect-square rounded-[18px] overflow-hidden bg-[#EFECE4] mb-2.5">
                    <ShimmerImage
                      src={item.image || null}
                      alt={item.name}
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {(item.isBestseller || item.isNew) && (
                      <span
                        className={`absolute top-2 start-2 px-2 py-0.5 rounded-full text-[9px] font-bold backdrop-blur-md shadow-xs ${
                          item.isBestseller
                            ? 'bg-[#DFAF71]/90 text-[#003F2F]'
                            : 'bg-[#61CE70]/90 text-[#003F2F]'
                        }`}
                      >
                        {item.isBestseller ? t.bestsellerBadge : t.newBadge}
                      </span>
                    )}
                    <BouncyButton
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className="absolute top-2 end-2 w-7.5 h-7.5 rounded-full glass-panel flex items-center justify-center shadow-sm"
                      aria-label={item.name}
                    >
                      <AnimatedHeart
                        active={isFav}
                        className="w-3.5 h-3.5"
                        inactiveClassName="text-[#003F2F]/75"
                      />
                    </BouncyButton>
                  </div>

                  <div className="px-1 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <h3 className="text-[14px] font-bold text-[#003F2F] leading-snug line-clamp-2">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-[#66706B] line-clamp-1 mt-0.5">{subtitle}</p>
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <span dir="ltr" className="text-[14px] sm:text-[15px] font-extrabold text-[#003F2F]">
                        {formatDT(item.price, displayCurrency)}
                      </span>

                      {qty > 0 ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1 rounded-full bg-[#003F2F]/8 p-0.5"
                        >
                          <BouncyButton
                            onClick={() => onQuickDecrement(item.id)}
                            className="w-7 h-7 rounded-full bg-white text-[#003F2F] flex items-center justify-center shadow-xs"
                            aria-label="-"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </BouncyButton>
                          <RollingNumber
                            value={qty}
                            className="text-xs font-extrabold text-[#003F2F] min-w-4 justify-center"
                          />
                          <BouncyButton
                            onClick={() => onQuickAdd(item)}
                            className="w-7 h-7 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-xs"
                            aria-label="+"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </BouncyButton>
                        </div>
                      ) : (
                        <BouncyButton
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickAdd(item);
                          }}
                          className="w-8.5 h-8.5 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-md shadow-[#003F2F]/25"
                          aria-label={item.name}
                        >
                          <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
                        </BouncyButton>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        <footer className="pt-6 pb-2 text-center">
          <p className="text-[11px] text-[#66706B]/85">
            {t.developedBy}{' '}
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
