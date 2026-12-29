import React, { useEffect, useRef, useState } from 'react';
import { animate, AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  ArrowLeft,
  Coffee,
  Menu,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { AppLang, CartItem, StoreConfig } from '../types';
import { BackButton, BouncyButton, RollingDT, RollingNumber, SPRING_BOUNCY } from './Bouncy';
import { localizeCurrency, useT } from '../i18n';
import {
  attachIosDragHaptic,
  attachIosTapHaptic,
  type DragHapticHandle,
  triggerDeviceHaptic,
} from '../utils/haptics';

interface CartViewProps {
  store: StoreConfig;
  lang?: AppLang;
  cart: CartItem[];
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  orderNote: string;
  onChangeTableNumber: (t: string) => void;
  onChangeServiceMode: (mode: 'table' | 'counter') => void;
  onChangeOrderNote: (n: string) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onClearCart: () => void;
  onBack: () => void;
  onOpenDrawer: () => void;
  onBrowseMenu: () => void;
  onCheckout: () => Promise<void> | void;
}

export const CartView: React.FC<CartViewProps> = ({
  store,
  lang = 'fr',
  cart,
  tableNumber,
  serviceMode,
  orderNote,
  onChangeTableNumber,
  onChangeServiceMode,
  onChangeOrderNote,
  onUpdateQty,
  onClearCart,
  onBack,
  onOpenDrawer,
  onBrowseMenu,
  onCheckout,
}) => {
  const t = useT(lang);
  const displayCurrency = localizeCurrency(store.currency, lang);
  const [submitting, setSubmitting] = useState(false);
  const [scratchBounce, setScratchBounce] = useState(false);
  const draggingRef = useRef(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const confirmBtnRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const dragHapticRef = useRef<DragHapticHandle | null>(null);
  const completeSlideRef = useRef<() => Promise<void>>(async () => {});
  const slideX = useMotionValue(0);
  const [maxSlide, setMaxSlide] = useState(210);
  const hapticStepRef = useRef(0);

  useEffect(() => {
    const syncMaxSlide = () => {
      if (trackRef.current) {
        setMaxSlide(Math.max(140, trackRef.current.offsetWidth - 66));
      }
    };
    syncMaxSlide();
    window.addEventListener('resize', syncMaxSlide);
    return () => window.removeEventListener('resize', syncMaxSlide);
  }, [cart.length]);

  useEffect(() => {
    const hasCart = cart.length > 0;
    const disabled = submitting || !hasCart;
    const stopTap = attachIosTapHaptic(confirmBtnRef.current, disabled);
    const dragHandle = attachIosDragHaptic(knobRef.current, {
      disabled,
      onTap: () => {
        if (!draggingRef.current) void completeSlideRef.current();
      },
    });
    dragHapticRef.current = dragHandle;
    return () => {
      stopTap();
      dragHandle.destroy();
      if (dragHapticRef.current === dragHandle) dragHapticRef.current = null;
    };
  }, [cart.length > 0, submitting]);

  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const subtotal = cart.reduce((sum, c) => {
    const extrasPrice = c.extras.reduce((eSum, ex) => eSum + ex.price, 0);
    return sum + (c.basePrice + c.variantDelta + extrasPrice) * c.quantity;
  }, 0);
  const total = subtotal;

  const tables = Array.from({ length: Math.max(1, store.tableCount || 20) }, (_, i) =>
    String(i + 1).padStart(2, '0')
  );

  const scratchScale = useTransform(slideX, [0, -maxSlide], [0, 1]);
  const textOpacity = useTransform(slideX, [0, -maxSlide * 0.52], [1, 0.08]);
  const revealedOpacity = useTransform(slideX, [-maxSlide * 0.18, -maxSlide * 0.78], [0, 1]);

  const triggerOrder = async () => {
    if (submitting || cart.length === 0) return;
    setScratchBounce(true);
    setSubmitting(true);
    try {
      await onCheckout();
    } finally {
      setSubmitting(false);
      setTimeout(() => setScratchBounce(false), 450);
      animate(slideX, 0, { type: 'spring', stiffness: 360, damping: 28 });
    }
  };

  const completeSlideAndSubmit = async () => {
    if (submitting || cart.length === 0) return;
    const width = trackRef.current ? Math.max(140, trackRef.current.offsetWidth - 66) : maxSlide;
    setMaxSlide(width);
    triggerDeviceHaptic([55, 45, 55, 220, 42, 60, 42, 60, 42, 60, 42, 60, 55]);
    await animate(slideX, -width, {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1],
    }).finished;
    await triggerOrder();
  };
  completeSlideRef.current = completeSlideAndSubmit;

  const handleSlideEnd = (
    _e?: MouseEvent | TouchEvent | PointerEvent,
    info?: { offset?: { x: number }; velocity?: { x: number } }
  ) => {
    setTimeout(() => {
      draggingRef.current = false;
    }, 60);
    hapticStepRef.current = 0;
    const current = slideX.get();
    const width = trackRef.current ? Math.max(140, trackRef.current.offsetWidth - 66) : maxSlide;
    const offsetX = info?.offset?.x ?? current;
    const velocityX = info?.velocity?.x ?? 0;
    if (current <= -Math.min(width * 0.28, 82) || offsetX <= -64 || velocityX <= -200) {
      dragHapticRef.current?.trigger();
      void completeSlideAndSubmit();
    } else {
      animate(slideX, 0, { type: 'spring', stiffness: 420, damping: 28 });
    }
  };

  return (
    <motion.div
      key="cart-view"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-[100dvh] pb-10"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 glass-panel border-b border-[#003F2F]/6 px-4 sm:px-6 py-3.5">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <BackButton
            onClick={onBack}
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
            aria-label={t.backLabel}
          />

          <div className="text-center">
            <h1 className="text-lg font-bold text-[#003F2F] leading-tight">{t.cartTitle}</h1>
            <p className="text-xs font-medium text-[#66706B]">
              {t.cartItemsLabel(totalCount)} ·{' '}
              {serviceMode === 'counter' ? t.counter : `${t.table} ${tableNumber}`}
            </p>
          </div>

          {cart.length > 0 ? (
            <BouncyButton
              onClick={onClearCart}
              className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#6A1413]"
              aria-label="Clear"
            >
              <Trash2 className="w-4 h-4" />
            </BouncyButton>
          ) : (
            <BouncyButton
              onClick={onOpenDrawer}
              className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
              aria-label={t.navMenu}
            >
              <Menu className="w-4.5 h-4.5" />
            </BouncyButton>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 space-y-4">
        {cart.length === 0 ? (
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass-card rounded-[30px] p-10 text-center space-y-4 mt-8"
          >
            <div className="w-16 h-16 mx-auto rounded-full bg-[#DFAF71]/25 flex items-center justify-center text-[#003F2F]">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#003F2F]">{t.cartEmptyTitle}</h2>
              <p className="text-sm text-[#66706B]">{t.cartEmptySubtitle}</p>
            </div>
            <BouncyButton
              onClick={onBrowseMenu}
              className="px-7 py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-sm font-bold shadow-lg shadow-[#003F2F]/20"
            >
              {t.cartBrowseCta}
            </BouncyButton>
          </motion.div>
        ) : (
          <>
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {cart.map((item) => {
                  const extrasPrice = item.extras.reduce((s, ex) => s + ex.price, 0);
                  const lineTotal =
                    (item.basePrice + item.variantDelta + extrasPrice) * item.quantity;
                  const detailsParts: string[] = [];
                  if (item.variantLabel) detailsParts.push(item.variantLabel);
                  if (item.sugarLevel && item.sugarLevel !== 'Normal')
                    detailsParts.push(item.sugarLevel);
                  if (item.extras.length > 0)
                    detailsParts.push(`+${item.extras.map((e) => e.name).join(', ')}`);
                  if (item.note) detailsParts.push(`« ${item.note} »`);

                  return (
                    <motion.div
                      key={item.cartKey}
                      layout
                      initial={{ opacity: 0, y: 12, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -30, scale: 0.92 }}
                      transition={SPRING_BOUNCY}
                      className="glass-card rounded-[24px] p-3 flex items-center gap-3"
                    >
                      <div className="w-15 h-15 rounded-[16px] overflow-hidden bg-[#EFECE4] shrink-0">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="text-[15px] font-bold text-[#003F2F] truncate">
                          {item.name}
                        </h3>
                        {detailsParts.length > 0 && (
                          <p className="text-[11px] text-[#66706B] line-clamp-1">
                            {detailsParts.join(' · ')}
                          </p>
                        )}
                        <div dir="ltr" className="text-[14px] font-extrabold text-[#003F2F] mt-1 inline-block">
                          <RollingDT amount={lineTotal} currency={displayCurrency} />
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <BouncyButton
                          onClick={() => onUpdateQty(item.cartKey, -1)}
                          className="w-8 h-8 rounded-full bg-[#F1EFE9] text-[#003F2F] flex items-center justify-center"
                          aria-label="-"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </BouncyButton>
                        <RollingNumber
                          value={item.quantity}
                          className="min-w-5 justify-center text-sm font-extrabold text-[#003F2F]"
                        />
                        <BouncyButton
                          onClick={() => onUpdateQty(item.cartKey, 1)}
                          className="w-8 h-8 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-sm"
                          aria-label="+"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </BouncyButton>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            <div className="rounded-[24px] p-4 bg-gradient-to-r from-[#DFAF71]/45 via-[#E8D5B0]/55 to-[#61CE70]/25 backdrop-blur-xl border border-[#DFAF71]/50 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shrink-0 shadow-sm">
                    {serviceMode === 'table' ? (
                      <UtensilsCrossed className="w-4.5 h-4.5" />
                    ) : (
                      <Coffee className="w-4.5 h-4.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#003F2F]">
                      {serviceMode === 'table'
                        ? `${t.cartModeTable} · ${t.table} ${tableNumber}`
                        : t.cartModeCounter}
                    </div>
                    <div className="text-[11px] font-medium text-[#003F2F]/75">
                      {t.tableService}
                    </div>
                  </div>
                </div>

                <BouncyButton
                  onClick={() =>
                    onChangeServiceMode(serviceMode === 'table' ? 'counter' : 'table')
                  }
                  className={`w-13 h-7.5 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                    serviceMode === 'table' ? 'bg-[#003F2F]' : 'bg-[#003F2F]/35'
                  }`}
                  aria-label={t.cartTableLabel}
                >
                  <motion.div
                    layout
                    transition={SPRING_BOUNCY}
                    className={`w-5.5 h-5.5 rounded-full bg-white shadow-md ${
                      serviceMode === 'table' ? 'ms-auto' : 'me-auto'
                    }`}
                  />
                </BouncyButton>
              </div>

              {serviceMode === 'table' && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {tables.map((tab) => {
                    const active = tab === tableNumber;
                    return (
                      <BouncyButton
                        key={tab}
                        onClick={() => onChangeTableNumber(tab)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                          active
                            ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                            : 'bg-white/75 text-[#003F2F]'
                        }`}
                      >
                        T·{tab}
                      </BouncyButton>
                    );
                  })}
                </div>
              )}
            </div>

            <input
              type="text"
              value={orderNote}
              onChange={(e) => onChangeOrderNote(e.target.value)}
              placeholder={t.cartOrderNotePlaceholder}
              className="w-full px-4 py-3 rounded-[20px] glass-card border border-[#003F2F]/22 text-xs sm:text-sm text-[#003F2F] placeholder:text-[#66706B]/75 focus:outline-none focus:border-[#003F2F]/60"
            />

            <div className="glass-card rounded-[24px] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-sm text-[#66706B]">
                <span className="flex items-center gap-1.5">
                  {t.cartSubtotal} (<RollingNumber value={totalCount} className="text-sm font-bold text-[#003F2F]" />)
                </span>
                <span dir="ltr" className="font-semibold text-[#003F2F]">
                  <RollingDT amount={subtotal} currency={displayCurrency} />
                </span>
              </div>
              <div className="flex items-center justify-between text-sm text-[#66706B]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#BC7E34]" />
                  {t.tableService} ({serviceMode === 'table' ? `${t.table} ${tableNumber}` : t.counter})
                </span>
                <span className="font-semibold text-[#3D5A40]">
                  {lang === 'ar' ? 'مشمول' : lang === 'en' ? 'Included' : 'Inclus'}
                </span>
              </div>
              <div className="border-t border-dashed border-[#003F2F]/15 my-1" />
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-base font-bold text-[#003F2F]">{t.cartTotal}</span>
                <span dir="ltr" className="text-2xl font-extrabold text-[#003F2F]">
                  <RollingDT amount={total} currency={displayCurrency} />
                </span>
              </div>
            </div>

            <div className="pt-2 pb-4">
              <motion.div
                ref={trackRef}
                animate={scratchBounce ? { scale: [1, 1.03, 0.98, 1] } : { scale: 1 }}
                transition={SPRING_BOUNCY}
                onMouseEnter={() => {
                  if (trackRef.current) setMaxSlide(Math.max(150, trackRef.current.offsetWidth - 66));
                }}
                dir="ltr"
                className="relative h-15 rounded-full bg-[#003F2F] p-1.5 flex items-center justify-between shadow-2xl shadow-[#003F2F]/30 overflow-hidden select-none border border-[#DFAF71]/35"
              >
                {/* Metallic Gold Scratch-Reveal Layer Wiping Right -> Left */}
                <motion.div
                  aria-hidden="true"
                  style={{
                    scaleX: scratchScale,
                    transformOrigin: '100% 50%',
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, #DFAF71 0px, #DFAF71 8px, #F4D297 8px, #F4D297 16px)',
                  }}
                  className="absolute inset-0 pointer-events-none rounded-full"
                />

                {/* Scratch Revealed Confirmation Label */}
                <motion.div
                  aria-hidden="true"
                  style={{ opacity: revealedOpacity }}
                  className="absolute inset-0 pointer-events-none flex items-center justify-center text-[#003F2F] font-extrabold text-sm tracking-wide"
                >
                  <span>{submitting ? t.checkoutSending : t.checkoutBtn}</span>
                </motion.div>

                <motion.div
                  ref={confirmBtnRef}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!draggingRef.current) void completeSlideAndSubmit();
                    }
                  }}
                  onClick={() => {
                    if (!draggingRef.current) void completeSlideAndSubmit();
                  }}
                  style={{ opacity: textOpacity }}
                  className="relative z-10 flex-1 text-start ps-5 pe-4 h-full text-white font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <span>{t.checkoutSending}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span>{t.checkoutBtn} ·</span>
                      <RollingDT amount={total} currency={displayCurrency} />
                    </span>
                  )}
                </motion.div>

                <motion.div
                  ref={knobRef}
                  drag="x"
                  dragDirectionLock
                  dragConstraints={{ left: -maxSlide, right: 0 }}
                  dragElastic={0.08}
                  style={{ x: slideX, touchAction: 'pan-y' }}
                  onPointerDown={() => triggerDeviceHaptic(32)}
                  onDragStart={() => {
                    hapticStepRef.current = 0;
                    if (trackRef.current) {
                      setMaxSlide(Math.max(140, trackRef.current.offsetWidth - 66));
                    }
                  }}
                  onDrag={() => {
                    const absX = Math.abs(slideX.get());
                    if (absX > 4) {
                      draggingRef.current = true;
                    }
                    const step = Math.floor(absX / 20);
                    if (step > hapticStepRef.current) {
                      hapticStepRef.current = step;
                      dragHapticRef.current?.trigger();
                      triggerDeviceHaptic(28);
                    }
                  }}
                  onDragEnd={handleSlideEnd}
                  whileTap={{ scale: 0.94 }}
                  whileDrag={{ scale: 1.08, rotate: -6 }}
                  onClick={() => {
                    if (!draggingRef.current) void completeSlideAndSubmit();
                  }}
                  className="relative z-20 ms-auto w-12 h-12 rounded-full bg-[#DFAF71] text-[#003F2F] flex items-center justify-center shadow-lg cursor-grab active:cursor-grabbing shrink-0 ring-4 ring-white/25"
                  title={t.checkoutBtn}
                >
                  <motion.span
                    animate={{ x: [0, -3.5, 0] }}
                    transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
                    className="flex items-center justify-center"
                  >
                    <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
                  </motion.span>
                </motion.div>
              </motion.div>
            </div>
          </>
        )}
      </main>
    </motion.div>
  );
};
