import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { ArrowLeft, Heart } from 'lucide-react';
import { attachIosTapHaptic, isIosDevice, triggerDeviceHaptic } from '../utils/haptics';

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
export const BouncyButton = React.forwardRef<HTMLButtonElement, BouncyButtonProps>(({
  holdScale = 0.9,
  hoverScale = 1.025,
  className = '',
  children,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  ...rest
}, forwardedRef) => {
  const [holding, setHolding] = useState(false);
  const internalRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = internalRef.current;
    if (!el) return;
    return attachIosTapHaptic(el, Boolean(rest.disabled));
  }, [rest.disabled]);

  const setRefs = (node: HTMLButtonElement | null) => {
    internalRef.current = node;
    if (typeof forwardedRef === 'function') {
      forwardedRef(node);
    } else if (forwardedRef) {
      forwardedRef.current = node;
    }
  };

  return (
    <motion.button
      ref={setRefs}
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
      onClick={(e) => {
        if (!rest.disabled && !isIosDevice()) {
          triggerDeviceHaptic(16);
        }
        onClick?.(e);
      }}
      className={`cursor-pointer select-none touch-manipulation ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
});

BouncyButton.displayName = 'BouncyButton';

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

interface AnimatedHeartProps {
  active: boolean;
  className?: string;
  activeClassName?: string;
  inactiveClassName?: string;
}

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * Interactive favorite heart icon with crimson halo pulse & pop micro-burst on activation.
 */
export const AnimatedHeart: React.FC<AnimatedHeartProps> = ({
  active,
  className = 'w-3.5 h-3.5',
  activeClassName = 'fill-[#6A1413] text-[#6A1413]',
  inactiveClassName = 'text-[#003F2F]/75',
}) => {
  const prevRef = useRef(active);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (active && !prevRef.current) {
      setBurstKey((k) => k + 1);
    }
    prevRef.current = active;
  }, [active]);

  return (
    <span className="relative inline-flex items-center justify-center">
      {burstKey > 0 && active && (
        <>
          <motion.span
            key={`ring-${burstKey}`}
            initial={{ scale: 0.45, opacity: 0.85 }}
            animate={{ scale: 2.15, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 rounded-full border-2 border-[#6A1413] pointer-events-none"
          />
          {BURST_ANGLES.map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <motion.span
                key={`spark-${burstKey}-${deg}`}
                initial={{ x: 0, y: 0, scale: 1, opacity: 0.95 }}
                animate={{
                  x: Math.cos(rad) * 14,
                  y: Math.sin(rad) * 14,
                  scale: 0,
                  opacity: 0,
                }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
                className="absolute w-1 h-1 rounded-full bg-[#6A1413] pointer-events-none"
              />
            );
          })}
        </>
      )}
      <motion.span
        key={active ? `liked-${burstKey}` : 'unliked'}
        initial={active ? { scale: 0.72, rotate: -14 } : { scale: 1.12, rotate: 8 }}
        animate={
          active
            ? { scale: [0.72, 1.46, 0.88, 1.14, 1], rotate: [-14, 10, -4, 0] }
            : { scale: [1.12, 0.82, 1], rotate: [8, 0] }
        }
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="inline-flex items-center justify-center"
      >
        <Heart className={`${className} transition-colors ${active ? activeClassName : inactiveClassName}`} />
      </motion.span>
    </span>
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
