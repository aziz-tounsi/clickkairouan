import React, { useState } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

export const SPRING_BOUNCY = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 22,
  mass: 0.65,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 28,
  mass: 0.8,
};

export const SPRING_SHEET = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 32,
  mass: 0.9,
};

export const SPRING_SMOOTH = SPRING_SHEET;


interface BouncyButtonProps extends HTMLMotionProps<'button'> {
  holdScale?: number;
  hoverScale?: number;
  children: React.ReactNode;
}

/**
 * Interactive iOS-style bouncy button with crisp press-and-hold squish + spring rebound.
 */
export const BouncyButton: React.FC<BouncyButtonProps> = ({
  holdScale = 0.9,
  hoverScale = 1.025,
  className = '',
  children,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  ...rest
}) => {
  const [holding, setHolding] = useState(false);

  return (
    <motion.button
      whileHover={{ scale: rest.disabled ? 1 : hoverScale }}
      whileTap={{ scale: rest.disabled ? 1 : holdScale }}
      animate={{
        scale: holding && !rest.disabled ? holdScale : 1,
      }}
      transition={SPRING_BOUNCY}
      onPointerDown={(e) => {
        if (!rest.disabled) setHolding(true);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        setHolding(false);
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        setHolding(false);
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        setHolding(false);
        onPointerCancel?.(e);
      }}
      className={`cursor-pointer select-none touch-manipulation ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
};

export function formatDT(price: number, currency = 'DT'): string {
  const num = Number(price) || 0;
  const formatted = Number.isInteger(num) ? num.toFixed(0) : num.toFixed(2).replace(/\.?0+$/, '');
  return `${formatted} ${currency}`;
}

export function formatReceiptDT(price: number): string {
  const num = Number(price) || 0;
  return `${num.toFixed(2)} DT`;
}

export function prettifyCategoryName(name: string): string {
  const clean = name.trim();
  const map: Record<string, string> = {
    BREAKFAST: 'Breakfast',
    'Crêpes': 'Crêpes',
    PATISSERIE: 'Pâtisserie',
    THE: 'Thés',
    'Cafés': 'Cafés',
    'JUE FRAIS': 'Jus Frais',
    FRAPPUCCINO: 'Frappuccino',
    'MILK-SHAKE': 'Milk-Shake',
    SMOOTHIES: 'Smoothies',
    'BOISSONS FRAICHES': 'Boissons Fraîches',
    'BOISSONS CHAUDES': 'Boissons Chaudes',
    'EAU MINERAL ET BOISSONS GAZEUSE': 'Eaux & Sodas',
    Extra: 'Extras',
    Chicha: 'Chicha',
  };
  return map[clean] || clean;
}
