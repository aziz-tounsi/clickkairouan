import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, ShoppingBag, Sparkles, Utensils } from 'lucide-react';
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
  const previewThumb = lastAddedItem?.image || cart[0]?.image;

  return (
    <div className="fixed bottom-4 left-0 right-0 z-40 flex flex-col items-center pointer-events-none px-4 safe-pb">
      {/* Floating mini item tile above center FAB (matching Screenshots 2 & 3!) */}
      <AnimatePresence>
        {previewThumb && totalCount > 0 && (
          <motion.div
            key={previewThumb}
            initial={{ opacity: 0, y: 18, scale: 0.6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.6 }}
            transition={SPRING_BOUNCY}
            className="mb-2.5 pointer-events-auto"
          >
            <BouncyButton
              onClick={onOpenLastAdded}
              className="w-12 h-12 rounded-[16px] glass-card p-1 shadow-xl shadow-[#003F2F]/20 border border-white/90 overflow-hidden relative"
              aria-label="Dernier article ajouté"
            >
              <img
                src={previewThumb}
                alt=""
                className="w-full h-full object-cover rounded-[12px]"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#61CE70] border-2 border-white" />
            </BouncyButton>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Frosted Glass Pill Dock (exact 3-slot layout from Screenshots 2 & 3) */}
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto glass-dock rounded-[34px] px-5 py-2.5 flex items-center justify-between gap-7 sm:gap-10 min-w-[272px] max-w-[360px] w-full relative"
      >
        {/* Left Tab: Accueil / Découvrir */}
        <BouncyButton
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-2xl transition-colors ${
            currentView === 'home' ? 'text-[#003F2F]' : 'text-[#66706B]'
          }`}
        >
          <Sparkles
            className={`w-5 h-5 ${
              currentView === 'home' ? 'fill-[#DFAF71] text-[#003F2F]' : ''
            }`}
          />
          <span className="text-[11px] font-bold tracking-tight">Accueil</span>
        </BouncyButton>

        {/* Center Raised Circular FAB: Carte / Menu */}
        <BouncyButton
          onClick={() => onNavigate('browse')}
          holdScale={0.86}
          className={`w-14 h-14 -my-1 rounded-full flex items-center justify-center shadow-xl transition-colors relative ${
            currentView === 'browse'
              ? 'bg-[#DFAF71] text-[#003F2F] shadow-[#DFAF71]/35'
              : 'bg-[#003F2F] text-[#DFAF71] shadow-[#003F2F]/35'
          }`}
          aria-label="Ouvrir la carte"
        >
          {currentView === 'browse' ? (
            <Utensils className="w-6 h-6 stroke-[2.2]" />
          ) : (
            <Plus className="w-7 h-7 stroke-[2.5]" />
          )}
        </BouncyButton>

        {/* Right Tab: Panier */}
        <BouncyButton
          onClick={() => onNavigate('cart')}
          className={`relative flex flex-col items-center gap-0.5 px-2 py-1 rounded-2xl transition-colors ${
            currentView === 'cart' ? 'text-[#003F2F]' : 'text-[#66706B]'
          }`}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            <AnimatePresence>
              {totalCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={SPRING_BOUNCY}
                  className="absolute -top-1.5 -right-2 min-w-4.5 h-4.5 px-1 rounded-full bg-[#003F2F] text-[#DFAF71] text-[9px] font-extrabold flex items-center justify-center border border-white"
                >
                  {totalCount}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <span className="text-[11px] font-bold tracking-tight">Panier</span>
        </BouncyButton>
      </nav>
    </div>
  );
};
