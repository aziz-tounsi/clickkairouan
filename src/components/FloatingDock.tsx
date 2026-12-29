import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, ShoppingBag, Utensils, Zap } from 'lucide-react';
import type { AppLang, AppView, CartItem, MenuItem } from '../types';
import { BouncyButton, SPRING_BOUNCY } from './Bouncy';
import { useT } from '../i18n';

interface FloatingDockProps {
  currentView: AppView;
  lang: AppLang;
  cart: CartItem[];
  lastAddedItem?: MenuItem | null;
  onNavigate: (view: AppView) => void;
  onOpenLastAdded: () => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  currentView,
  lang,
  cart,
  lastAddedItem,
  onNavigate,
  onOpenLastAdded,
}) => {
  const t = useT(lang);
  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const previewThumb =
    lastAddedItem?.image || cart[0]?.image || '/images/categories/1785352374670.webp';

  return (
    <div className="fixed bottom-3.5 left-0 right-0 z-40 flex flex-col items-center pointer-events-none px-4 safe-pb">
      {/* Compact rounded glass dock — smaller & tighter radius while center orb stands bigger */}
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto relative glass-dock rounded-[28px] px-4 py-1.5 flex items-center justify-between gap-3 w-auto min-w-[208px] max-w-[244px] overflow-visible shadow-[0_14px_34px_rgba(0,40,30,0.16)]"
      >
        {/* Left Slot: Menu (Zap) */}
        <BouncyButton
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[48px] py-0.5 rounded-full transition-colors ${
            currentView === 'home' ? 'text-[#003F2F]' : 'text-[#66706B]'
          }`}
          aria-label={t.navMenu}
        >
          <Zap
            className={`w-4.5 h-4.5 transition-transform ${
              currentView === 'home'
                ? 'fill-[#003F2F] text-[#003F2F] scale-105'
                : 'fill-[#66706B]/20 text-[#66706B]'
            }`}
          />
          <span className="text-[10px] font-bold tracking-tight leading-none">{t.navMenu}</span>
        </BouncyButton>

        {/* Center Slot: Big Circular "+" Orb (explicitly larger than the compact dock bar) */}
        <div className="relative flex items-center justify-center -my-3.5 shrink-0">
          <AnimatePresence mode="popLayout">
            <motion.div
              key={previewThumb + ':' + totalCount}
              initial={{ opacity: 0, y: 12, scale: 0.55, rotate: -18 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: -9 }}
              exit={{ opacity: 0, y: 8, scale: 0.6 }}
              transition={SPRING_BOUNCY}
              className="absolute -top-7 -left-5 z-0"
            >
              <BouncyButton
                onClick={totalCount > 0 ? onOpenLastAdded : () => onNavigate('browse')}
                className="w-10 h-10 rounded-[12px] bg-white p-0.5 shadow-[0_8px_20px_rgba(0,40,30,0.2)] border border-white/95 overflow-hidden relative block"
                aria-label={t.recentPreviewLabel}
              >
                <img
                  src={previewThumb}
                  alt=""
                  className="w-full h-full object-cover rounded-[9px]"
                />
                {totalCount > 0 && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#61CE70] border-2 border-white shadow-xs" />
                )}
              </BouncyButton>
            </motion.div>
          </AnimatePresence>

          <BouncyButton
            onClick={() => onNavigate('browse')}
            holdScale={0.86}
            className={`relative z-10 w-[62px] h-[62px] rounded-full flex items-center justify-center shadow-[0_14px_28px_rgba(0,38,28,0.34)] border-[3px] border-white/85 transition-colors ${
              currentView === 'browse'
                ? 'bg-[#003F2F] text-[#DFAF71]'
                : 'bg-[#0E1110] text-white'
            }`}
            aria-label={t.fullMenu}
          >
            {currentView === 'browse' ? (
              <Utensils className="w-6 h-6 stroke-[2.2]" />
            ) : (
              <Plus className="w-7 h-7 stroke-[2.2]" />
            )}
          </BouncyButton>
        </div>

        {/* Right Slot: Cart */}
        <BouncyButton
          onClick={() => onNavigate('cart')}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[48px] py-0.5 rounded-full transition-colors ${
            currentView === 'cart' ? 'text-[#003F2F]' : 'text-[#66706B]'
          }`}
          aria-label={t.navCart}
        >
          <div className="relative">
            <ShoppingBag className="w-4.5 h-4.5 stroke-[2]" />
            <AnimatePresence>
              {totalCount > 0 && (
                <motion.span
                  key={totalCount}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={SPRING_BOUNCY}
                  className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#003F2F] text-[#DFAF71] text-[9px] font-extrabold flex items-center justify-center border border-white shadow-xs"
                >
                  {totalCount}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <span className="text-[10px] font-bold tracking-tight leading-none">{t.navCart}</span>
        </BouncyButton>
      </nav>
    </div>
  );
};
