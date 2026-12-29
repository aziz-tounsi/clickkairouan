import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, ShoppingBag, Utensils, Zap } from 'lucide-react';
import type { AppView, CartItem, MenuItem } from '../types';
import { BouncyButton, SPRING_BOUNCY } from './Bouncy';

interface FloatingDockProps {
  currentView: AppView;
  cart: CartItem[];
  lastAddedItem?: MenuItem | null;
  onNavigate: (view: AppView) => void;
  onOpenLastAdded: () => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  currentView,
  cart,
  lastAddedItem,
  onNavigate,
  onOpenLastAdded,
}) => {
  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const previewThumb =
    lastAddedItem?.image || cart[0]?.image || '/images/categories/1785352374670.webp';

  return (
    <div className="fixed bottom-3.5 left-0 right-0 z-40 flex flex-col items-center pointer-events-none px-4 safe-pb">
      {/* Frosted Pill Dock matching Screenshot reference */}
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto relative glass-dock rounded-[36px] px-7 pt-3 pb-2.5 flex flex-col items-center min-w-[290px] max-w-[356px] w-full overflow-visible"
      >
        <div className="w-full flex items-center justify-between gap-4 relative">
          {/* Left Slot: Zap Icon ("Accueil") */}
          <BouncyButton
            onClick={() => onNavigate('home')}
            className={`flex flex-col items-center justify-center gap-0.5 min-w-[60px] py-1 rounded-2xl transition-colors ${
              currentView === 'home' ? 'text-[#121715]' : 'text-[#66706B]'
            }`}
            aria-label="Accueil Click’airouan"
          >
            <Zap
              className={`w-5 h-5 transition-transform ${
                currentView === 'home'
                  ? 'fill-[#121715] text-[#121715] scale-105'
                  : 'fill-[#66706B]/25 text-[#66706B]'
              }`}
            />
            <span className="text-[11px] font-bold tracking-tight">Menu</span>
          </BouncyButton>

          {/* Center Slot: Dark Circular "+" Button with tilted floating preview card peeking above left */}
          <div className="relative flex items-center justify-center -my-1">
            <AnimatePresence mode="popLayout">
              <motion.div
                key={previewThumb + ':' + totalCount}
                initial={{ opacity: 0, y: 12, scale: 0.55, rotate: -18 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotate: -9 }}
                exit={{ opacity: 0, y: 8, scale: 0.6 }}
                transition={SPRING_BOUNCY}
                className="absolute -top-9 -left-7 z-0"
              >
                <BouncyButton
                  onClick={totalCount > 0 ? onOpenLastAdded : () => onNavigate('browse')}
                  className="w-12 h-12 rounded-[14px] bg-white p-1 shadow-[0_10px_24px_rgba(0,40,30,0.22)] border border-white/95 overflow-hidden relative block"
                  aria-label="Aperçu article récent"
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
              className={`relative z-10 w-[56px] h-[56px] rounded-full flex items-center justify-center shadow-[0_12px_26px_rgba(0,0,0,0.32)] transition-colors ${
                currentView === 'browse'
                  ? 'bg-[#003F2F] text-[#DFAF71]'
                  : 'bg-[#0E1110] text-white'
              }`}
              aria-label="Parcourir toute la carte"
            >
              {currentView === 'browse' ? (
                <Utensils className="w-6 h-6 stroke-[2.2]" />
              ) : (
                <Plus className="w-7 h-7 stroke-[2.1]" />
              )}
            </BouncyButton>
          </div>

          {/* Right Slot: ShoppingBag ("Panier") */}
          <BouncyButton
            onClick={() => onNavigate('cart')}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[60px] py-1 rounded-2xl transition-colors ${
              currentView === 'cart' ? 'text-[#121715]' : 'text-[#66706B]'
            }`}
            aria-label="Voir le panier"
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5 stroke-[1.9]" />
              <AnimatePresence>
                {totalCount > 0 && (
                  <motion.span
                    key={totalCount}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={SPRING_BOUNCY}
                    className="absolute -top-1.5 -right-2.5 min-w-4.5 h-4.5 px-1 rounded-full bg-[#003F2F] text-[#DFAF71] text-[9px] font-extrabold flex items-center justify-center border border-white shadow-xs"
                  >
                    {totalCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <span className="text-[11px] font-bold tracking-tight">Panier</span>
          </BouncyButton>
        </div>

        {/* Bottom Home Indicator Pill inside dock */}
        <div className="w-24 h-1 rounded-full bg-[#121715]/85 mt-2" />
      </nav>
    </div>
  );
};
