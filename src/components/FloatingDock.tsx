import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, ShoppingBag, Utensils, Zap } from 'lucide-react';
import type { AppLang, AppView, CartItem, MenuItem } from '../types';
import { BouncyButton, RollingNumber, SPRING_BOUNCY } from './Bouncy';
import { ShimmerImage } from './Skeletons';
import { useT } from '../i18n';
import { isAndroidDevice } from '../utils/haptics';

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
  const androidPerf = isAndroidDevice();
  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const previewThumb =
    totalCount > 0
      ? lastAddedItem?.image || cart.find((c) => Boolean(c.image))?.image || null
      : null;

  return (
    <div className="fixed bottom-4 left-0 right-0 z-40 flex flex-col items-center pointer-events-none px-4 safe-pb">
      {/* Top-pinched frosted floating dock with straight pill bottom & native CSS path() for real blur on PC/Android/iOS */}
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto relative rounded-full px-4 py-2.5 h-[62px] flex items-center justify-between gap-2 w-[244px] overflow-visible drop-shadow-[0_18px_36px_rgba(0,40,30,0.22)]"
      >
        {/* Clipped frosted glass surface using inline path() so Blink/Chromium preserves bold backdrop-filter blur */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: androidPerf ? 'rgba(255, 255, 255, 0.99)' : 'rgba(255, 255, 255, 0.98)',
            WebkitClipPath:
              "path('M 31 0 L 68 0 C 87 0, 95 21, 122 21 C 149 21, 157 0, 176 0 L 213 0 A 31 31 0 0 1 213 62 L 31 62 A 31 31 0 0 1 31 0 Z')",
            clipPath:
              "path('M 31 0 L 68 0 C 87 0, 95 21, 122 21 C 149 21, 157 0, 176 0 L 213 0 A 31 31 0 0 1 213 62 L 31 62 A 31 31 0 0 1 31 0 Z')",
            WebkitBackdropFilter: androidPerf ? 'none' : 'blur(6px) saturate(110%)',
            backdropFilter: androidPerf ? 'none' : 'blur(6px) saturate(110%)',
            transform: androidPerf ? 'none' : 'translateZ(0)',
          }}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 244 62"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <path
            d="M 31 0 L 68 0 C 87 0, 95 21, 122 21 C 149 21, 157 0, 176 0 L 213 0 A 31 31 0 0 1 213 62 L 31 62 A 31 31 0 0 1 31 0 Z"
            fill="rgba(255, 255, 255, 0.65)"
            stroke="none"
          />
        </svg>

        {/* Left Slot: Menu (Zap) */}
        <BouncyButton
          onClick={() => onNavigate('home')}
          className={`relative z-10 flex flex-col items-center justify-center gap-0.5 min-w-[50px] py-0.5 rounded-full transition-colors ${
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

        {/* Center Slot: Prominent Circular "+" Orb + Active Cart Item Preview Thumbnail */}
        <div className="relative flex items-center justify-center -mt-6 -mb-1 -translate-y-2 shrink-0">
          <AnimatePresence mode="popLayout">
            {totalCount > 0 && previewThumb && (
              <motion.div
                key={previewThumb + ':' + totalCount}
                initial={{ opacity: 0, y: 12, scale: 0.55, rotate: -18 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotate: -9 }}
                exit={{ opacity: 0, y: 8, scale: 0.45 }}
                transition={SPRING_BOUNCY}
                className="absolute -top-7 -left-5 z-0"
              >
                <BouncyButton
                  onClick={onOpenLastAdded}
                  className="w-11 h-11 rounded-[13px] bg-white p-0.5 shadow-[0_8px_20px_rgba(0,40,30,0.22)] border border-white/95 overflow-hidden relative block"
                  aria-label={t.recentPreviewLabel}
                >
                  <ShimmerImage
                    src={previewThumb}
                    alt=""
                    loading="eager"
                    wrapperClassName="w-full h-full rounded-[10px]"
                    className="w-full h-full object-cover rounded-[10px]"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#61CE70] border-2 border-white shadow-xs" />
                </BouncyButton>
              </motion.div>
            )}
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
