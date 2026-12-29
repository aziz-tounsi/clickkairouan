import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';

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

interface BackButtonProps extends Omit<BouncyButtonProps, 'children'> {
  iconClassName?: string;
  children?: React.ReactNode;
}

/**
 * Consistent Return button that animates its inner ArrowLeft icon inward on press/click.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  iconClassName = 'w-4.5 h-4.5',
  children,
  onClick,
  ...rest
}) => {
  const [kicking, setKicking] = useState(false);
  const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

  return (
    <BouncyButton
      onClick={(e) => {
        setKicking(true);
        setTimeout(() => setKicking(false), 320);
        onClick?.(e);
      }}
      {...rest}
    >
      <motion.span
        whileTap={{ x: isRtl ? 5 : -5, scale: 0.85 }}
        animate={
          kicking
            ? { x: isRtl ? [0, 6, -1, 0] : [0, -6, 1, 0], scale: [1, 0.85, 1.06, 1] }
            : { x: 0, scale: 1 }
        }
        transition={SPRING_BOUNCY}
        className="inline-flex items-center justify-center shrink-0"
      >
        <ArrowLeft className={`${iconClassName} rtl:rotate-180`} />
      </motion.span>
      {children}
    </BouncyButton>
  );
};

interface RollingNumberProps {
  value: number;
  decimals?: number;
  trimTrailingZeros?: boolean;
  suffix?: string;
  prefix?: string;
  className?: string;
}

const slotRollVariants = {
  enter: (dir: 1 | -1) => ({
    y: dir > 0 ? '-85%' : '85%',
    opacity: 0,
    filter: 'blur(4px)',
  }),
  center: {
    y: '0%',
    opacity: 1,
    filter: 'blur(0px)',
  },
  exit: (dir: 1 | -1) => ({
    y: dir > 0 ? '85%' : '-85%',
    opacity: 0,
    filter: 'blur(4px)',
  }),
};

/**
 * Casino / odometer blurry vertical rolling number counter.
 * Rolls top-to-bottom on increment and bottom-to-top on decrement with subtle motion blur.
 */
export const RollingNumber: React.FC<RollingNumberProps> = ({
  value,
  decimals = 0,
  trimTrailingZeros = true,
  suffix = '',
  prefix = '',
  className = '',
}) => {
  const num = Number(value) || 0;
  const trackerRef = useRef<{ val: number; dir: 1 | -1 }>({ val: num, dir: 1 });
  if (num !== trackerRef.current.val) {
    trackerRef.current = { val: num, dir: num > trackerRef.current.val ? 1 : -1 };
  }
  const direction = trackerRef.current.dir;

  const formatted =
    decimals > 0
      ? trimTrailingZeros && Number.isInteger(num)
        ? num.toFixed(0)
        : num.toFixed(decimals).replace(trimTrailingZeros ? /\.?0+$/ : /$^/, '')
      : Math.round(num).toString();

  const chars = formatted.split('');

  return (
    <span
      dir="ltr"
      className={`inline-flex items-baseline overflow-hidden tabular-nums leading-none ${className}`}
    >
      {prefix && <span className="me-0.5">{prefix}</span>}
      {chars.map((ch, idx) => {
        const slotIndex = chars.length - idx;
        return (
          <span
            key={`slot-${slotIndex}`}
            className="relative inline-flex items-center justify-center overflow-hidden h-[1.18em]"
          >
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.span
                key={`${slotIndex}:${ch}`}
                custom={direction}
                variants={slotRollVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{
                  duration: 0.18,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="inline-block will-change-transform leading-none"
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
      {suffix && (
        <span className={suffix.startsWith(' ') ? 'ms-1' : ''}>{suffix.trim()}</span>
      )}
    </span>
  );
};

interface RollingDTProps {
  amount: number;
  currency?: string;
  className?: string;
}

export const RollingDT: React.FC<RollingDTProps> = ({
  amount,
  currency = 'DT',
  className = '',
}) => (
  <RollingNumber
    value={Number(amount) || 0}
    decimals={2}
    trimTrailingZeros
    suffix={` ${currency}`}
    className={className}
  />
);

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
