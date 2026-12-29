import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, ShoppingBag, Utensils, Zap } from 'lucide-react';
import type { AppLang, AppView, CartItem, MenuItem } from '../types';
import { BouncyButton, RollingNumber, SPRING_BOUNCY } from './Bouncy';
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
    <div className="fixed bottom-4 left-0 right-0 z-40 flex flex-col items-center pointer-events-none px-4 safe-pb">
      {/* Normalized hourglass / liquid-droplet pinch clipPath for translucent backdrop blur */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <clipPath id="ck-hourglass-dock-clip" clipPathUnits="objectBoundingBox">
            <path d="M 0.127 0 L 0.263 0 C 0.347 0, 0.381 0.367, 0.5 0.367 C 0.619 0.367, 0.653 0, 0.737 0 L 0.873 0 A 0.127 0.5 0 0 1 0.873 1 L 0.737 1 C 0.653 1, 0.619 0.700, 0.5 0.700 C 0.381 0.700, 0.347 1, 0.263 1 L 0.127 1 A 0.127 0.5 0 0 1 0.127 0 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* Hourglass-pinched light frosted floating dock with standout elevated center action orb */}
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto relative rounded-full px-4 py-2.5 flex items-center justify-between gap-2 w-auto min-w-[230px] max-w-[246px] overflow-visible drop-shadow-[0_18px_36px_rgba(0,40,30,0.18)]"
      >
        {/* Clipped frosted glass surface pinched inward under the + orb like a sand-timer / dot of water */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-white/88 backdrop-blur-[28px] backdrop-saturate-[200%]"
          style={{
            clipPath: 'url(#ck-hourglass-dock-clip)',
            WebkitClipPath: 'url(#ck-hourglass-dock-clip)',
          }}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 236 60"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <path
            d="M 30 1 L 62 1 C 82 1, 90 22, 118 22 C 146 22, 154 1, 174 1 L 206 1 A 29 29 0 0 1 206 59 L 174 59 C 154 59, 146 42, 118 42 C 90 42, 82 59, 62 59 L 30 59 A 29 29 0 0 1 30 1 Z"
            fill="rgba(255, 255, 255, 0.28)"
            stroke="rgba(255, 255, 255, 0.96)"
            strokeWidth="1.6"
          />
        </svg>

        {/* Left Slot: Menu (Zap) */}
        <BouncyButton
          onClick={() => onNavigate('home')}
          className={`relative z-10 flex flex-col items-center justify-center gap-0.5 min-w-[48px] py-0.5 rounded-full transition-colors ${
            currentView === 'home' ? 'text-[#003F2F]' : 'text-[#66706B]'
          }`}
          aria-label={t.navMenu}
        >
          <Zap
            className={`w-5 h-5 transition-transform ${
              currentView === 'home'
                ? 'fill-[#003F2F] text-[#003F2F] scale-105'
                : 'fill-[#66706B]/20 text-[#66706B]'
            }`}
          />
          <span className="text-[11px] font-bold tracking-tight leading-none">{t.navMenu}</span>
        </BouncyButton>

        {/* Center Slot: Prominent Circular "+" Orb elevated gracefully over pinched waist */}
        <div className="relative flex items-center justify-center -mt-6 -mb-1 -translate-y-1.5 shrink-0">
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
                className="w-11 h-11 rounded-[13px] bg-white p-0.5 shadow-[0_8px_20px_rgba(0,40,30,0.22)] border border-white/95 overflow-hidden relative block"
                aria-label={t.recentPreviewLabel}
              >
                <img
                  src={previewThumb}
                  alt=""
                  className="w-full h-full object-cover rounded-[10px]"
                />
                {totalCount > 0 && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#61CE70] border-2 border-white shadow-xs" />
                )}
              </BouncyButton>
            </motion.div>
          </AnimatePresence>

          <BouncyButton
            onClick={() => onNavigate('browse')}
            holdScale={0.86}
            className={`relative z-10 w-[70px] h-[70px] rounded-full flex items-center justify-center shadow-[0_16px_32px_rgba(0,38,28,0.36)] border-[3.5px] border-white/85 transition-colors ${
              currentView === 'browse'
                ? 'bg-[#003F2F] text-[#DFAF71]'
                : 'bg-[#0E1110] text-white'
            }`}
            aria-label={t.fullMenu}
          >
            {currentView === 'browse' ? (
              <Utensils className="w-7 h-7 stroke-[2.2]" />
            ) : (
              <Plus className="w-8 h-8 stroke-[2.2]" />
            )}
          </BouncyButton>
        </div>

        {/* Right Slot: Cart */}
        <BouncyButton
          onClick={() => onNavigate('cart')}
          className={`relative z-10 flex flex-col items-center justify-center gap-0.5 min-w-[48px] py-0.5 rounded-full transition-colors ${
            currentView === 'cart' ? 'text-[#003F2F]' : 'text-[#66706B]'
          }`}
          aria-label={t.navCart}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5 stroke-[2]" />
            <AnimatePresence>
              {totalCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={SPRING_BOUNCY}
                  className="absolute -top-1.5 -right-2.5 min-w-4.5 h-4.5 px-1 rounded-full bg-[#003F2F] text-[#DFAF71] text-[10px] font-extrabold flex items-center justify-center border border-white shadow-xs"
                >
                  <RollingNumber value={totalCount} />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <span className="text-[11px] font-bold tracking-tight leading-none">{t.navCart}</span>
        </BouncyButton>
      </nav>
    </div>
  );
};
