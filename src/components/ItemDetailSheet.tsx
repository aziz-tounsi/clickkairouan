import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Heart,
  Maximize2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { AppLang, CartExtra, Category, MenuItem, StoreConfig } from '../types';
import { BouncyButton, RollingDT, RollingNumber, SPRING_BOUNCY, SPRING_SHEET, formatDT } from './Bouncy';
import {
  localizeCategoryName,
  localizeCurrency,
  localizeItemSubtitle,
  useT,
} from '../i18n';

interface ItemDetailSheetProps {
  item: MenuItem | null;
  store: StoreConfig;
  lang?: AppLang;
  categories: Category[];
  extraItems: MenuItem[];
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onAddToCart: (payload: {
    item: MenuItem;
    quantity: number;
    variantLabel?: string;
    variantDelta: number;
    sugarLevel?: string;
    extras: CartExtra[];
    note?: string;
  }) => void;
}

export const ItemDetailSheet: React.FC<ItemDetailSheetProps> = ({
  item,
  store,
  lang = 'fr',
  categories,
  extraItems,
  isFavorite,
  onToggleFavorite,
  onClose,
  onAddToCart,
}) => {
  const t = useT(lang);
  const displayCurrency = localizeCurrency(store.currency, lang);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [sugarLevel, setSugarLevel] = useState('Normal');
  const [selectedExtraIds, setSelectedExtraIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (item) {
      setQuantity(1);
      setSelectedVariantIdx(0);
      setSugarLevel('Normal');
      setSelectedExtraIds([]);
      setNote('');
      setZoomed(false);
    }
  }, [item]);

  const category = useMemo(
    () => categories.find((c) => c.id === item?.categoryId),
    [categories, item]
  );

  const isDrink = useMemo(() => {
    const n = (category?.name || '').toLowerCase();
    return (
      n.includes('café') ||
      n.includes('cafe') ||
      n.includes('the') ||
      n.includes('thé') ||
      n.includes('jue') ||
      n.includes('jus') ||
      n.includes('frap') ||
      n.includes('milk') ||
      n.includes('smooth') ||
      n.includes('boisson')
    );
  }, [category]);

  const canHaveExtras = useMemo(() => {
    const n = (category?.name || '').toLowerCase();
    return !n.includes('eau') && !n.includes('extra') && !n.includes('chicha');
  }, [category]);

  const hasCustomVariants = Boolean(item?.variants && item.variants.length > 0);
  const activeVariant = hasCustomVariants ? item!.variants[selectedVariantIdx] : undefined;
  const variantDelta = activeVariant ? activeVariant.priceDelta : 0;

  const chosenExtras: CartExtra[] = extraItems
    .filter((ex) => selectedExtraIds.includes(ex.id))
    .map((ex) => ({ id: ex.id, name: ex.name, price: ex.price }));

  const extrasTotal = chosenExtras.reduce((sum, ex) => sum + ex.price, 0);
  const unitPrice = (item?.price || 0) + variantDelta + extrasTotal;
  const lineTotal = unitPrice * quantity;

  const toggleExtra = (id: string) => {
    setSelectedExtraIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    if (!item) return;
    onAddToCart({
      item,
      quantity,
      variantLabel: activeVariant?.label,
      variantDelta,
      sugarLevel: isDrink ? sugarLevel : undefined,
      extras: chosenExtras,
      note: note.trim() || undefined,
    });
    onClose();
  };

  const categoryTitle = category ? localizeCategoryName(category, lang) : t.navMenu;
  const itemDesc = item ? localizeItemSubtitle(item, lang) : '';

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          key="item-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            key={item.id}
            initial={{ y: '100%', scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: '100%', scale: 0.96 }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92dvh] rounded-t-[34px] sm:rounded-[34px] glass-panel bg-[#F8F6F0]/92 shadow-2xl border border-white/85 flex flex-col overflow-hidden"
          >
            {/* Mobile Drag Indicator */}
            <div className="pt-3 pb-1 flex justify-center sm:hidden shrink-0">
              <div className="w-11 h-1 rounded-full bg-[#003F2F]/20" />
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto no-scrollbar px-4 sm:px-5 pt-2 pb-4 space-y-4">
              {/* Hero Photo Card */}
              <div className="relative rounded-[26px] overflow-hidden bg-[#ECE9E0] aspect-square sm:aspect-[5/4] shadow-inner group">
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                )}

                <div className="absolute top-3 start-3 flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold backdrop-blur-md shadow-sm ${
                      item.isBestseller
                        ? 'bg-[#DFAF71]/95 text-[#003F2F]'
                        : item.isNew
                          ? 'bg-[#61CE70]/95 text-[#003F2F]'
                          : 'glass-panel text-[#003F2F]'
                    }`}
                  >
                    {item.isBestseller
                      ? t.bestsellerBadge
                      : item.isNew
                        ? t.newBadge
                        : categoryTitle}
                  </span>
                </div>

                <div className="absolute top-3 end-3 flex items-center gap-2">
                  <BouncyButton
                    onClick={() => setZoomed(true)}
                    className="h-8 px-2.5 rounded-full glass-panel text-[11px] font-bold text-[#003F2F] flex items-center gap-1 shadow-sm"
                    aria-label="Zoom"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Zoom
                  </BouncyButton>
                  <BouncyButton
                    onClick={() => onToggleFavorite(item.id)}
                    className="w-8 h-8 rounded-full glass-panel flex items-center justify-center shadow-sm"
                    aria-label={item.name}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isFavorite ? 'fill-[#6A1413] text-[#6A1413]' : 'text-[#003F2F]'
                      }`}
                    />
                  </BouncyButton>
                  <BouncyButton
                    onClick={onClose}
                    className="w-8 h-8 rounded-full bg-[#003F2F]/80 text-white backdrop-blur-md flex items-center justify-center shadow-sm"
                    aria-label={t.closeLabel}
                  >
                    <motion.span
                      whileHover={{ rotate: 90 }}
                      whileTap={{ scale: 0.85, rotate: 90 }}
                      transition={SPRING_BOUNCY}
                      className="flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </motion.span>
                  </BouncyButton>
                </div>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="text-2xl font-bold text-[#003F2F] leading-tight">
                    {item.name}
                  </h2>
                  <p className="text-xs font-medium text-[#66706B]">
                    {categoryTitle}
                    {itemDesc ? ` · ${itemDesc}` : ''}
                  </p>
                </div>

                <div className="shrink-0 glass-card rounded-full px-3 py-1.5 flex items-center gap-1 text-xs font-bold text-[#003F2F]">
                  <Star className="w-3.5 h-3.5 fill-[#DFAF71] text-[#DFAF71]" />
                  <span>{item.rating.toFixed(1)}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 py-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span dir="ltr" className="text-[26px] font-extrabold tracking-tight text-[#003F2F]">
                    <RollingDT amount={unitPrice} currency={displayCurrency} />
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DFAF71]/35 px-2.5 py-1 text-[11px] font-bold text-[#003F2F]">
                    <Sparkles className="w-3 h-3 text-[#BC7E34]" />
                    {t.tableService}
                  </span>
                </div>

                {hasCustomVariants ? (
                  <div className="flex items-center gap-1.5 bg-white/80 rounded-full p-1 border border-[#003F2F]/8">
                    {item.variants.map((v, idx) => {
                      const active = idx === selectedVariantIdx;
                      return (
                        <BouncyButton
                          key={v.label}
                          onClick={() => setSelectedVariantIdx(idx)}
                          className={`min-w-9 h-9 px-2.5 rounded-full text-xs font-bold transition-colors ${
                            active
                              ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                              : 'text-[#003F2F]/70 hover:bg-[#003F2F]/5'
                          }`}
                        >
                          {v.label}
                        </BouncyButton>
                      );
                    })}
                  </div>
                ) : (
                  isDrink && (
                    <div className="flex items-center gap-1 bg-white/80 rounded-full p-1 border border-[#003F2F]/8">
                      {[
                        [t.sugarNone, 'Sans sucre'],
                        [t.sugarNormal, 'Normal'],
                        [t.sugarExtra, 'Bien sucré'],
                      ].map(([short, full]) => {
                        const active = sugarLevel === full || (short === t.sugarNormal && sugarLevel === 'Normal');
                        return (
                          <BouncyButton
                            key={full}
                            onClick={() => setSugarLevel(full === 'Normal' ? 'Normal' : full)}
                            className={`h-8 px-2.5 rounded-full text-[11px] font-bold transition-colors ${
                              active
                                ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                                : 'text-[#003F2F]/70 hover:bg-[#003F2F]/5'
                            }`}
                            title={full}
                          >
                            {short}
                          </BouncyButton>
                        );
                      })}
                    </div>
                  )
                )}
              </div>

              {(item.ingredient || item.description) && (
                <div className="glass-card rounded-[20px] p-3.5 text-sm text-[#3D5A40] leading-relaxed">
                  {itemDesc || item.ingredient || item.description}
                </div>
              )}

              {canHaveExtras && extraItems.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#003F2F]/65">
                    {t.itemExtrasLabel}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {extraItems.map((ex) => {
                      const selected = selectedExtraIds.includes(ex.id);
                      return (
                        <BouncyButton
                          key={ex.id}
                          onClick={() => toggleExtra(ex.id)}
                          className={`px-3 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                            selected
                              ? 'bg-[#003F2F] text-[#DFAF71] border-[#003F2F]'
                              : 'glass-card text-[#003F2F] border-[#003F2F]/10'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5 text-[#61CE70]" />}
                          <span>{ex.name}</span>
                          <span dir="ltr" className="opacity-75">
                            +{formatDT(ex.price, displayCurrency)}
                          </span>
                        </BouncyButton>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.itemNotePlaceholder}
                  className="w-full px-4 py-3 rounded-[18px] glass-card border border-[#003F2F]/22 text-xs sm:text-sm text-[#003F2F] placeholder:text-[#66706B]/70 focus:outline-none focus:border-[#003F2F]/60"
                />
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3.5 glass-panel border-t border-[#003F2F]/8 flex items-center gap-3 shrink-0 safe-pb">
              <div className="flex items-center gap-2 glass-card rounded-full p-1.5 shrink-0">
                <BouncyButton
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 rounded-full bg-[#F1EFE9] text-[#003F2F] flex items-center justify-center"
                  aria-label="-"
                >
                  <Minus className="w-4 h-4" />
                </BouncyButton>
                <RollingNumber
                  value={quantity}
                  className="min-w-6 justify-center text-base font-extrabold text-[#003F2F]"
                />
                <BouncyButton
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-9 h-9 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center"
                  aria-label="+"
                >
                  <Plus className="w-4 h-4" />
                </BouncyButton>
              </div>

              <BouncyButton
                onClick={handleConfirm}
                holdScale={0.94}
                className="flex-1 h-12.5 rounded-full bg-[#003F2F] text-white ps-5 pe-1.5 flex items-center justify-between gap-2 shadow-xl shadow-[#003F2F]/25"
              >
                <span className="text-sm sm:text-base font-bold truncate inline-flex items-center gap-1.5">
                  <span>{t.addToCartBtn} ·</span>
                  <RollingDT amount={lineTotal} currency={displayCurrency} />
                </span>
                <span className="w-9.5 h-9.5 rounded-full bg-[#DFAF71] text-[#003F2F] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4.5 h-4.5 stroke-[2.2]" />
                </span>
              </BouncyButton>
            </div>
          </motion.div>

          <AnimatePresence>
            {zoomed && item.image && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomed(false);
                }}
                className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-xl flex items-center justify-center p-4"
              >
                <motion.img
                  initial={{ scale: 0.85 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0.85 }}
                  transition={SPRING_BOUNCY}
                  src={item.image}
                  alt={item.name}
                  className="max-w-full max-h-[85dvh] rounded-3xl object-contain shadow-2xl"
                />
                <button
                  type="button"
                  onClick={() => setZoomed(false)}
                  className="absolute top-5 end-5 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
