import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Coffee,
  Menu,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { CartItem, StoreConfig } from '../types';
import { BouncyButton, SPRING_BOUNCY, formatDT } from './Bouncy';

interface CartViewProps {
  store: StoreConfig;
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
  const [submitting, setSubmitting] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const slideX = useMotionValue(0);
  const [maxSlide, setMaxSlide] = useState(210);

  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const subtotal = cart.reduce((sum, c) => {
    const extrasPrice = c.extras.reduce((eSum, ex) => eSum + ex.price, 0);
    return sum + (c.basePrice + c.variantDelta + extrasPrice) * c.quantity;
  }, 0);
  const total = subtotal;

  const tables = Array.from({ length: Math.max(1, store.tableCount || 20) }, (_, i) =>
    String(i + 1).padStart(2, '0')
  );

  const textOpacity = useTransform(slideX, [0, maxSlide * 0.7], [1, 0.2]);

  const triggerOrder = async () => {
    if (submitting || cart.length === 0) return;
    setSubmitting(true);
    try {
      await onCheckout();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSlideEnd = () => {
    const current = slideX.get();
    const width = trackRef.current ? trackRef.current.offsetWidth - 64 : maxSlide;
    if (current >= width * 0.65) {
      triggerOrder();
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
      {/* Top Bar (Exact Screenshot 5 & 6) */}
      <header className="sticky top-0 z-30 glass-panel border-b border-[#003F2F]/6 px-4 sm:px-6 py-3.5">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <BouncyButton
            onClick={onBack}
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
            aria-label="Retour"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </BouncyButton>

          <div className="text-center">
            <h1 className="text-lg font-bold text-[#003F2F] leading-tight">Mon Panier</h1>
            <p className="text-xs font-medium text-[#66706B]">
              {totalCount} {totalCount > 1 ? 'articles' : 'article'} ·{' '}
              {serviceMode === 'counter' ? 'Au comptoir' : `Table ${tableNumber}`}
            </p>
          </div>

          {cart.length > 0 ? (
            <BouncyButton
              onClick={onClearCart}
              className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#6A1413]"
              aria-label="Vider le panier"
              title="Vider le panier"
            >
              <Trash2 className="w-4 h-4" />
            </BouncyButton>
          ) : (
            <BouncyButton
              onClick={onOpenDrawer}
              className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
              aria-label="Menu"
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
              <h2 className="text-xl font-bold text-[#003F2F]">Votre panier est vide</h2>
              <p className="text-sm text-[#66706B]">
                Parcourez la carte et sélectionnez vos boissons ou crêpes pour votre table.
              </p>
            </div>
            <BouncyButton
              onClick={onBrowseMenu}
              className="px-7 py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-sm font-bold shadow-lg shadow-[#003F2F]/20"
            >
              Explorer la carte
            </BouncyButton>
          </motion.div>
        ) : (
          <>
            {/* Cart Items List (Exact Screenshot 5 & 6 card rows) */}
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
                        <div className="text-[14px] font-extrabold text-[#003F2F] mt-1">
                          {formatDT(lineTotal, store.currency)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <BouncyButton
                          onClick={() => onUpdateQty(item.cartKey, -1)}
                          className="w-8 h-8 rounded-full bg-[#F1EFE9] text-[#003F2F] flex items-center justify-center"
                          aria-label="Diminuer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </BouncyButton>
                        <span className="min-w-4 text-center text-sm font-extrabold text-[#003F2F]">
                          {item.quantity}
                        </span>
                        <BouncyButton
                          onClick={() => onUpdateQty(item.cartKey, 1)}
                          className="w-8 h-8 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-sm"
                          aria-label="Augmenter"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </BouncyButton>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {/* Highlighted In-Store Table / Service Card (Adapted from Screenshots 5 & 6 green banner using Clickairouan Gold/Mint) */}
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
                        ? `Service à table · Table ${tableNumber}`
                        : 'Retrait au comptoir'}
                    </div>
                    <div className="text-[11px] font-medium text-[#003F2F]/75">
                      Sur place · Paiement au serveur ou comptoir
                    </div>
                  </div>
                </div>

                {/* iOS Toggle Switch */}
                <BouncyButton
                  onClick={() =>
                    onChangeServiceMode(serviceMode === 'table' ? 'counter' : 'table')
                  }
                  className={`w-13 h-7.5 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                    serviceMode === 'table' ? 'bg-[#003F2F]' : 'bg-[#003F2F]/35'
                  }`}
                  aria-label="Basculer service à table / comptoir"
                >
                  <motion.div
                    layout
                    transition={SPRING_BOUNCY}
                    className={`w-5.5 h-5.5 rounded-full bg-white shadow-md ${
                      serviceMode === 'table' ? 'ml-auto' : 'mr-auto'
                    }`}
                  />
                </BouncyButton>
              </div>

              {serviceMode === 'table' && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {tables.map((t) => {
                    const active = t === tableNumber;
                    return (
                      <BouncyButton
                        key={t}
                        onClick={() => onChangeTableNumber(t)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                          active
                            ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                            : 'bg-white/75 text-[#003F2F]'
                        }`}
                      >
                        T·{t}
                      </BouncyButton>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Optional Global Note */}
            <input
              type="text"
              value={orderNote}
              onChange={(e) => onChangeOrderNote(e.target.value)}
              placeholder="Précision pour votre table (ex: verres d'eau, sucre à part)..."
              className="w-full px-4 py-3 rounded-[20px] glass-card border border-[#003F2F]/22 text-xs sm:text-sm text-[#003F2F] placeholder:text-[#66706B]/75 focus:outline-none focus:border-[#003F2F]/60"
            />

            {/* Totals Summary Card (Exact Screenshot 5 & 6) */}
            <div className="glass-card rounded-[24px] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-sm text-[#66706B]">
                <span>Sous-total ({totalCount} articles)</span>
                <span className="font-semibold text-[#003F2F]">
                  {formatDT(subtotal, store.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm text-[#66706B]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#BC7E34]" />
                  Service sur place ({serviceMode === 'table' ? `Table ${tableNumber}` : 'Comptoir'})
                </span>
                <span className="font-semibold text-[#3D5A40]">Inclus</span>
              </div>
              <div className="border-t border-dashed border-[#003F2F]/15 my-1" />
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-base font-bold text-[#003F2F]">Total à régler sur place</span>
                <span className="text-2xl font-extrabold text-[#003F2F]">
                  {formatDT(total, store.currency)}
                </span>
              </div>
            </div>

            {/* Slide-to-Order OR Tap-to-Order Dark Pill CTA (Exact Screenshot 6!) */}
            <div className="pt-2 pb-4">
              <div
                ref={trackRef}
                onMouseEnter={() => {
                  if (trackRef.current) setMaxSlide(Math.max(150, trackRef.current.offsetWidth - 64));
                }}
                className="relative h-15 rounded-full bg-[#003F2F] p-1.5 flex items-center justify-between shadow-2xl shadow-[#003F2F]/30 overflow-hidden select-none"
              >
                {/* Left label */}
                <motion.button
                  type="button"
                  onClick={triggerOrder}
                  style={{ opacity: textOpacity }}
                  className="flex-1 text-left pl-5 pr-14 text-white font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
                >
                  <span>
                    {submitting
                      ? 'Envoi en cours...'
                      : `Commander · ${formatDT(total, store.currency)}`}
                  </span>
                  <span className="hidden xs:inline text-xs font-normal text-[#DFAF71]/85">
                    (Glisser ou appuyer)
                  </span>
                </motion.button>

                {/* Draggable Ring / Handle inside track (Screenshot 6!) */}
                <motion.div
                  drag="x"
                  dragConstraints={{ left: 0, right: maxSlide }}
                  dragElastic={0.08}
                  dragSnapToOrigin
                  style={{ x: slideX }}
                  onDragStart={() => {
                    if (trackRef.current) {
                      setMaxSlide(Math.max(140, trackRef.current.offsetWidth - 66));
                    }
                  }}
                  onDragEnd={handleSlideEnd}
                  whileTap={{ scale: 1.08 }}
                  onClick={triggerOrder}
                  className="w-12 h-12 rounded-full bg-[#DFAF71] text-[#003F2F] flex items-center justify-center shadow-lg cursor-grab active:cursor-grabbing shrink-0 ring-4 ring-white/20"
                  title="Glisser ou cliquer pour commander"
                >
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                </motion.div>
              </div>
            </div>
          </>
        )}
      </main>
    </motion.div>
  );
};
