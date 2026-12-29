import React, { useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  Activity,
  ChevronDown,
  CheckCircle2,
  Printer,
  RotateCcw,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { OrderRecord, StoreConfig } from '../types';
import { BouncyButton, SPRING_BOUNCY, formatReceiptDT } from './Bouncy';

interface ReceiptScreenProps {
  order: OrderRecord;
  store: StoreConfig;
  pointsEarned?: number;
  onTrackOrder: () => void;
  onNewOrder: () => void;
  onBackToMenu: () => void;
}

const BARCODE_WIDTHS = [
  2, 1, 3, 1, 2, 4, 1, 2, 1, 1, 3, 2, 1, 3, 1, 2, 2, 1, 4, 1, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3,
  1, 1, 2, 4, 1, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2,
];

export const ReceiptScreen: React.FC<ReceiptScreenProps> = ({
  order,
  store,
  pointsEarned,
  onTrackOrder,
  onNewOrder,
  onBackToMenu,
}) => {
  const [torn, setTorn] = useState(false);
  const [fallen, setFallen] = useState(false);
  const [reprintKey, setReprintKey] = useState(0);

  const dragY = useMotionValue(0);
  const dragX = useMotionValue(0);
  const tilt = useTransform(dragX, [-80, 0, 80], [-4, 0, 4]);
  const pullProgress = useTransform(dragY, [0, 110], [0, 1]);
  const tearGap = useTransform(dragY, [0, 110], [0, 14]);

  const createdDate = new Date(order.createdAt);
  const formattedDate = createdDate
    .toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
    .toUpperCase()
    .replace('.', '');
  const formattedTime = createdDate.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleTearOff = () => {
    if (torn) return;
    setTorn(true);
    setTimeout(() => {
      setFallen(true);
    }, 820);
  };

  const handleReprint = () => {
    dragY.set(0);
    dragX.set(0);
    setTorn(false);
    setFallen(false);
    setReprintKey((k) => k + 1);
  };

  return (
    <motion.div
      key="receipt-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-[100dvh] bg-[#11100E] text-[#FAF8F3] relative overflow-hidden flex flex-col items-center justify-between px-4 py-7 sm:py-10"
    >
      {/* Subtle Clickairouan Deep Emerald Radial Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(600px 420px at 50% 18%, rgba(0, 63, 47, 0.42), transparent 70%), radial-gradient(500px 350px at 50% 90%, rgba(223, 175, 113, 0.08), transparent 70%)',
        }}
      />

      {/* Top Header (Exact Screenshot 1!) */}
      <div className="relative z-10 w-full max-w-[360px] space-y-1">
        <div className="flex items-center justify-between">
          <span className="font-mono-receipt text-[11px] uppercase tracking-[0.18em] text-[#A8A39A]">
            COMMANDE #{order.orderNumber} ·{' '}
            {order.serviceMode === 'counter' ? 'COMPTOIR' : `TABLE ${order.tableNumber}`}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#61CE70]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#61CE70] animate-pulse" />
            Reçue
          </span>
        </div>
        <h1 className="font-serif-receipt text-[40px] sm:text-[44px] leading-[1.05] text-[#FAF8F3] tracking-tight">
          Order placed
        </h1>
      </div>

      {/* Thermal Printer Slot + Pull-to-Tear Falling Paper Stage (Exact Screenshot 1!) */}
      <div className="relative z-10 w-full max-w-[360px] flex flex-col items-center my-4">
        {/* Printer Housing Bezel */}
        <div className="w-full rounded-[16px] bg-gradient-to-b from-[#2E2A25] via-[#221F1B] to-[#151310] border border-white/12 shadow-[0_20px_50px_rgba(0,0,0,0.8)] px-4 py-3 flex items-center justify-between relative z-20">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#61CE70] shadow-[0_0_12px_#61CE70]" />
            <span className="text-[10px] font-mono-receipt uppercase tracking-widest text-white/40">
              {torn ? 'TORN' : 'READY'}
            </span>
          </div>
          <span className="font-serif-receipt text-base text-[#DFAF71]/85 tracking-wide">
            {store.name.toLowerCase()}
          </span>
          {/* Recessed paper slot slit */}
          <div className="absolute left-6 right-6 bottom-0 h-2 rounded-t-full bg-[#090807] shadow-[inset_0_2px_4px_rgba(0,0,0,0.95)]" />
        </div>

        {/* Receipt Paper Exit Mask */}
        <div className="w-full flex justify-center relative -mt-0.5 pt-0 min-h-[380px] overflow-visible">
          <AnimatePresence mode="wait">
            {!fallen ? (
              <motion.div
                key={`receipt-${reprintKey}`}
                initial={{ y: -230, opacity: 0.4 }}
                animate={
                  torn
                    ? {
                        y: 720,
                        x: dragX.get() * 1.4 + 26,
                        rotate: 11,
                        opacity: 0,
                        transition: { duration: 0.78, ease: [0.45, 0, 0.85, 0.35] },
                      }
                    : {
                        y: 0,
                        x: 0,
                        rotate: 0,
                        opacity: 1,
                        transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
                      }
                }
                drag={!torn}
                dragConstraints={{ top: 0, bottom: 210, left: -24, right: 24 }}
                dragElastic={{ top: 0.03, bottom: 0.25, left: 0.15, right: 0.15 }}
                dragSnapToOrigin={!torn}
                style={torn ? undefined : { y: dragY, x: dragX, rotate: tilt }}
                onDragEnd={(_e, info) => {
                  if (info.offset.y > 92 || info.velocity.y > 420) {
                    handleTearOff();
                  }
                }}
                whileDrag={{ cursor: 'grabbing' }}
                className="w-[84%] max-w-[296px] cursor-grab active:cursor-grabbing touch-none select-none relative z-10"
              >
                {/* Dynamic tear perforation indicator at printer mouth */}
                <motion.div
                  style={{ height: tearGap, opacity: pullProgress }}
                  className="w-full border-x border-dashed border-[#DFAF71]/40 flex items-center justify-center overflow-hidden"
                >
                  <span className="font-mono-receipt text-[9px] text-[#DFAF71] tracking-widest uppercase">
                    Relâcher pour détacher
                  </span>
                </motion.div>

                {/* Paper Receipt Sheet */}
                <div className="thermal-paper text-[#1B1917] px-5 pt-5 pb-4 relative">
                  {/* Top printer roll shadow */}
                  <div className="absolute top-0 left-0 right-0 h-4 bg-gradient-to-b from-black/20 to-transparent pointer-events-none" />

                  {/* Brand Logo + Title (Screenshot 1) */}
                  <div className="text-center space-y-1 pb-3">
                    <div className="flex items-center justify-center gap-1.5">
                      <img
                        src={store.iconUrl || '/images/brand/clickairouan-icon.png'}
                        alt={store.name}
                        className="w-5 h-5 object-contain rounded-full"
                      />
                      <span className="font-serif-receipt text-[24px] font-bold tracking-tight text-[#121110]">
                        {store.name.toLowerCase()}
                      </span>
                    </div>
                    <div className="font-mono-receipt text-[9px] tracking-[0.16em] text-[#5C5852] uppercase">
                      CAFÉ & ARTISANAT · KAIROUAN
                    </div>
                  </div>

                  <div className="border-t border-dashed border-[#B7B2A8] my-2" />

                  {/* Order # + Service Mode + Date */}
                  <div className="font-mono-receipt text-[10.5px] space-y-1 text-[#2A2724]">
                    <div className="flex justify-between font-semibold">
                      <span>ORDER #{order.orderNumber}</span>
                      <span>
                        {order.serviceMode === 'counter'
                          ? 'COMPTOIR'
                          : `TABLE ${order.tableNumber}`}
                      </span>
                    </div>
                    <div className="text-[#5C5852] text-[10px]">
                      {formattedDate} · {formattedTime}
                    </div>
                  </div>

                  <div className="border-t border-dashed border-[#B7B2A8] my-2.5" />

                  {/* Itemized Order Lines */}
                  <div className="font-mono-receipt text-[11px] space-y-1.5 text-[#1E1C1A]">
                    {order.items.map((item) => {
                      const extrasSum = item.extras.reduce((s, e) => s + e.price, 0);
                      const unitTotal = item.basePrice + item.variantDelta;
                      return (
                        <div key={item.cartKey} className="space-y-0.5">
                          <div className="flex justify-between gap-2 font-medium">
                            <span className="truncate">
                              {item.quantity} x {item.name}
                              {item.variantLabel ? `, ${item.variantLabel}` : ''}
                            </span>
                            <span className="shrink-0">
                              {formatReceiptDT(unitTotal * item.quantity)}
                            </span>
                          </div>
                          {item.sugarLevel && item.sugarLevel !== 'Normal' && (
                            <div className="pl-3 text-[10px] text-[#5C5852]">
                              · {item.sugarLevel}
                            </div>
                          )}
                          {item.extras.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex justify-between gap-2 pl-3 text-[10px] text-[#5C5852]"
                            >
                              <span>+ {ex.name}</span>
                              <span>{formatReceiptDT(ex.price * item.quantity)}</span>
                            </div>
                          ))}
                          {item.note && (
                            <div className="pl-3 text-[10px] italic text-[#5C5852]">
                              Note: {item.note}
                            </div>
                          )}
                          {extrasSum === -1 && <span />}
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t border-dashed border-[#B7B2A8] my-2.5" />

                  {/* Totals Block */}
                  <div className="font-mono-receipt text-[11px] space-y-1 text-[#2A2724]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{formatReceiptDT(order.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#5C5852]">
                      <span>Sur place ({order.serviceMode === 'counter' ? 'Comptoir' : `T·${order.tableNumber}`})</span>
                      <span>0.00 DT</span>
                    </div>
                    <div className="flex justify-between text-[13px] font-bold pt-1 text-[#121110]">
                      <span>TOTAL</span>
                      <span>{formatReceiptDT(order.total)}</span>
                    </div>
                    <div className="text-[10px] text-[#5C5852] pt-0.5">
                      {store.receiptFooterNote}
                    </div>
                  </div>

                  <div className="border-t border-dashed border-[#B7B2A8] my-2.5" />

                  <div className="font-mono-receipt text-[9.5px] uppercase tracking-wider text-center text-[#3D3A35] mb-2">
                    {order.serviceMode === 'counter'
                      ? `COMPTOIR · ${store.hours}`
                      : `TABLE ${order.tableNumber} · EN PRÉPARATION`}
                  </div>

                  {/* Crisp SVG Thermal Barcode */}
                  <div className="flex justify-center py-1">
                    <svg
                      viewBox="0 0 180 34"
                      className="w-[88%] h-8 text-[#141311]"
                      aria-hidden="true"
                    >
                      {(() => {
                        let cursor = 2;
                        return BARCODE_WIDTHS.map((w, idx) => {
                          const x = cursor;
                          cursor += w + (idx % 2 === 0 ? 1.3 : 1.8);
                          if (idx % 2 === 1) return null;
                          return (
                            <rect
                              key={idx}
                              x={x}
                              y={0}
                              width={w}
                              height={34}
                              fill="currentColor"
                            />
                          );
                        });
                      })()}
                    </svg>
                  </div>

                  {/* Footer Greeting */}
                  <div className="text-center font-serif-receipt text-xl text-[#1A1816] pt-1">
                    {store.receiptGreeting}
                  </div>
                </div>

                {/* Serrated Zig-Zag Paper Tear Bottom Edge (Exact Screenshot 1!) */}
                <svg
                  viewBox="0 0 300 12"
                  preserveAspectRatio="none"
                  className="w-full h-3 block drop-shadow-[0_12px_10px_rgba(0,0,0,0.45)]"
                >
                  <path
                    d="M0,0 L300,0 L292.5,10 L285,0 L277.5,10 L270,0 L262.5,10 L255,0 L247.5,10 L240,0 L232.5,10 L225,0 L217.5,10 L210,0 L202.5,10 L195,0 L187.5,10 L180,0 L172.5,10 L165,0 L157.5,10 L150,0 L142.5,10 L135,0 L127.5,10 L120,0 L112.5,10 L105,0 L97.5,10 L90,0 L82.5,10 L75,0 L67.5,10 L60,0 L52.5,10 L45,0 L37.5,10 L30,0 L22.5,10 L15,0 L7.5,10 Z"
                    fill="#F4F1EA"
                  />
                </svg>
              </motion.div>
            ) : (
              /* Post-Tear Confirmation Card after receipt falls away */
              <motion.div
                key="post-tear"
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={SPRING_BOUNCY}
                className="w-full rounded-[28px] bg-white/8 backdrop-blur-2xl border border-white/15 p-6 text-center space-y-4 mt-8"
              >
                <div className="w-14 h-14 mx-auto rounded-full bg-[#61CE70]/20 text-[#61CE70] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-serif-receipt text-3xl text-[#FAF8F3]">
                    Ticket détaché !
                  </h2>
                  <p className="text-xs sm:text-sm text-[#A8A39A]">
                    Votre commande #{order.orderNumber} est en cours de préparation pour{' '}
                    <span className="text-[#DFAF71] font-semibold">
                      {order.serviceMode === 'counter'
                        ? 'le comptoir'
                        : `la Table ${order.tableNumber}`}
                    </span>
                    .
                  </p>
                  {pointsEarned && pointsEarned > 0 && (
                    <div className="pt-1.5 flex justify-center">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DFAF71]/20 border border-[#DFAF71]/40 px-3 py-1 text-[11px] font-bold text-[#DFAF71]">
                        <Sparkles className="w-3.5 h-3.5" />
                        +{pointsEarned} pts & +1 Tampon ajoutés à votre carte !
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <BouncyButton
                    onClick={onTrackOrder}
                    className="py-2.5 px-2 rounded-full bg-[#61CE70] text-[#003F2F] text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-md whitespace-nowrap"
                  >
                    <Activity className="w-3.5 h-3.5 shrink-0" />
                    <span>Suivre</span>
                  </BouncyButton>

                  <BouncyButton
                    onClick={handleReprint}
                    className="py-2.5 px-2 rounded-full bg-white/12 hover:bg-white/18 text-[#FAF8F3] text-[11px] font-bold flex items-center justify-center gap-1.5 border border-white/15 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#DFAF71] shrink-0" />
                    <span>Reçu</span>
                  </BouncyButton>

                  <BouncyButton
                    onClick={onNewOrder}
                    className="py-2.5 px-2 rounded-full bg-[#DFAF71] text-[#003F2F] text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-md whitespace-nowrap"
                  >
                    <Utensils className="w-3.5 h-3.5 shrink-0" />
                    <span>Nouveau</span>
                  </BouncyButton>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Interactive Pull Hint & Single-Row Quick Actions */}
      <div className="relative z-10 w-full max-w-[360px] flex flex-col items-center gap-3 pb-2">
        {!torn ? (
          <>
            <motion.button
              type="button"
              onClick={handleTearOff}
              animate={{ y: [0, 5, 0] }}
              transition={{ repeat: Infinity, duration: 1.7, ease: 'easeInOut' }}
              className="flex flex-col items-center gap-1 text-[#A8A39A] hover:text-[#DFAF71] transition-colors cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
              <span className="text-xs font-medium">
                Glissez le ticket vers le bas pour le détacher
              </span>
            </motion.button>
            <div className="grid grid-cols-3 gap-2 w-full">
              <BouncyButton
                onClick={onTrackOrder}
                className="py-2 px-2 rounded-full bg-[#61CE70]/20 text-[#61CE70] border border-[#61CE70]/35 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>Suivre</span>
              </BouncyButton>
              <BouncyButton
                onClick={handleTearOff}
                className="py-2 px-2 rounded-full bg-white/10 text-white/85 border border-white/15 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-[#DFAF71] shrink-0" />
                <span>Reçu</span>
              </BouncyButton>
              <BouncyButton
                onClick={onBackToMenu}
                className="py-2 px-2 rounded-full bg-white/10 text-white/85 border border-white/15 text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Menu</span>
              </BouncyButton>
            </div>
          </>
        ) : (
          <BouncyButton
            onClick={onBackToMenu}
            className="px-6 py-2.5 rounded-full bg-white/10 text-white/80 text-xs font-semibold flex items-center gap-2 border border-white/10"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retour au menu
          </BouncyButton>
        )}
      </div>
    </motion.div>
  );
};


