import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useTransform,
  type HTMLMotionProps,
} from 'framer-motion';
import { ArrowLeft, Heart, X } from 'lucide-react';
import {
  attachIosDragHaptic,
  attachIosTapHaptic,
  type DragHapticHandle,
  isIosDevice,
  triggerDeviceHaptic,
} from '../utils/haptics';
import { ShimmerImage } from './Skeletons';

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

const isAndroidRuntime = () =>
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

const slotRollVariants = {
  enter: (dir: 1 | -1) => ({
    y: dir > 0 ? '-85%' : '85%',
    opacity: 0,
    ...(isAndroidRuntime() ? {} : { filter: 'blur(4px)' }),
  }),
  center: {
    y: '0%',
    opacity: 1,
    ...(isAndroidRuntime() ? {} : { filter: 'blur(0px)' }),
  },
  exit: (dir: 1 | -1) => ({
    y: dir > 0 ? '85%' : '-85%',
    opacity: 0,
    ...(isAndroidRuntime() ? {} : { filter: 'blur(4px)' }),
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

let activeScrollLockCount = 0;
let savedLockScrollY = 0;
let prevBodyStyleSnapshot: Partial<CSSStyleDeclaration> | null = null;
let prevHtmlOverflow = '';
let prevHtmlOverscroll = '';

/**
 * Reference-counted page scroll lock (including iOS Safari `position: fixed` freeze)
 * so any popup, lightbox, or sheet prevents background scrolling or rubber-banding.
 */
export function useBodyScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    activeScrollLockCount += 1;
    if (activeScrollLockCount === 1) {
      const html = document.documentElement;
      const body = document.body;
      savedLockScrollY = window.scrollY || window.pageYOffset || 0;
      prevHtmlOverflow = html.style.overflow;
      prevHtmlOverscroll = html.style.overscrollBehavior;
      prevBodyStyleSnapshot = {
        position: body.style.position,
        top: body.style.top,
        left: body.style.left,
        right: body.style.right,
        width: body.style.width,
        overflow: body.style.overflow,
        overscrollBehavior: body.style.overscrollBehavior,
        touchAction: body.style.touchAction,
      };

      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.position = 'fixed';
      body.style.top = `-${savedLockScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      body.style.touchAction = 'none';
    }

    return () => {
      activeScrollLockCount = Math.max(0, activeScrollLockCount - 1);
      if (activeScrollLockCount === 0 && typeof document !== 'undefined') {
        const html = document.documentElement;
        const body = document.body;
        const prevScrollBehavior = html.style.scrollBehavior;
        html.style.overflow = prevHtmlOverflow;
        html.style.overscrollBehavior = prevHtmlOverscroll;
        if (prevBodyStyleSnapshot) {
          body.style.position = prevBodyStyleSnapshot.position || '';
          body.style.top = prevBodyStyleSnapshot.top || '';
          body.style.left = prevBodyStyleSnapshot.left || '';
          body.style.right = prevBodyStyleSnapshot.right || '';
          body.style.width = prevBodyStyleSnapshot.width || '';
          body.style.overflow = prevBodyStyleSnapshot.overflow || '';
          body.style.overscrollBehavior = prevBodyStyleSnapshot.overscrollBehavior || '';
          body.style.touchAction = prevBodyStyleSnapshot.touchAction || '';
        }
        prevBodyStyleSnapshot = null;
        html.style.scrollBehavior = 'auto';
        window.scrollTo(0, savedLockScrollY);
        html.style.scrollBehavior = prevScrollBehavior;
      }
    };
  }, [active]);
}

interface BouncyBottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  zIndexClass?: string;
  maxWidthClass?: string;
  panelClassName?: string;
  bodyClassName?: string;
  testId?: string;
  asForm?: boolean;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
}

const SPRING_SHEET_BOUNCE = {
  type: 'spring' as const,
  stiffness: 370,
  damping: 26,
  mass: 0.85,
};

/**
 * Unified bouncy bottom-sheet subpage across Client & Admin:
 * - Locks background page scrolling & isolates clicks strictly inside the active sheet/backdrop.
 * - Drag UP (or tap handle) expands smoothly with bounce to full-screen (`96dvh`).
 * - Drag DOWN hides smoothly (or steps down from full-screen on a gentle pull).
 */
export const BouncyBottomSheet: React.FC<BouncyBottomSheetProps> = ({
  open,
  onClose,
  children,
  header,
  footer,
  zIndexClass = 'z-50',
  maxWidthClass = 'sm:max-w-lg',
  panelClassName = 'glass-panel bg-[#F8F6F0]/95 border border-white/85',
  bodyClassName = 'flex-1 overflow-y-auto no-scrollbar overscroll-contain touch-pan-y px-5 pb-5',
  testId,
  asForm = false,
  onSubmit,
}) => {
  useBodyScrollLock(open);
  const [expanded, setExpanded] = useState(false);
  const dragControls = useDragControls();
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const swipePointerRef = useRef<{ event: PointerEvent; x: number; y: number } | null>(null);
  const backdropPointerDownRef = useRef(false);
  const lastDragEndedAtRef = useRef(0);
  const lastDragMovedAtRef = useRef(0);

  useEffect(() => {
    if (!open || !expanded) {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
    }
    if (!open) {
      setExpanded(false);
    }
  }, [open, expanded]);

  useEffect(() => {
    const bodyEl = bodyRef.current;
    if (!open || !bodyEl || !expanded) return;

    const onDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, option')) {
        swipePointerRef.current = null;
        return;
      }
      swipePointerRef.current = { event, x: event.clientX, y: event.clientY };
    };

    const onMove = (event: PointerEvent) => {
      const start = swipePointerRef.current;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;

      if (Math.abs(dy) >= Math.abs(dx)) {
        const atTop = bodyEl.scrollTop <= 1;
        if (dy > 8 && atTop) {
          swipePointerRef.current = null;
          backdropPointerDownRef.current = false;
          dragControls.start(start.event);
          return;
        }
      }
      swipePointerRef.current = null;
    };

    const clear = () => {
      swipePointerRef.current = null;
    };

    bodyEl.addEventListener('pointerdown', onDown, { passive: true });
    bodyEl.addEventListener('pointermove', onMove, { passive: true });
    bodyEl.addEventListener('pointerup', clear, { passive: true });
    bodyEl.addEventListener('pointercancel', clear, { passive: true });
    return () => {
      bodyEl.removeEventListener('pointerdown', onDown);
      bodyEl.removeEventListener('pointermove', onMove);
      bodyEl.removeEventListener('pointerup', clear);
      bodyEl.removeEventListener('pointercancel', clear);
    };
  }, [open, expanded, dragControls]);

  const handleHeaderPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, textarea, select, a, label')) return;
    backdropPointerDownRef.current = false;
    dragControls.start(e);
  };

  const handleDragEnd = (
    _e: MouseEvent | TouchEvent | PointerEvent,
    info: { offset: { y: number }; velocity: { y: number } }
  ) => {
    lastDragEndedAtRef.current = Date.now();
    backdropPointerDownRef.current = false;
    const dy = info.offset.y;
    const vy = info.velocity.y;
    if (dy < -32 || vy < -260) {
      if (!expanded) {
        if (!isIosDevice()) triggerDeviceHaptic(18);
        setExpanded(true);
      }
      return;
    }
    if (dy > 50 || vy > 280) {
      if (!isIosDevice()) triggerDeviceHaptic(18);
      onClose();
    }
  };

  const expandedPxHeight =
    typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.95) : 760;

  const sharedPanelProps = {
    drag: 'y' as const,
    dragControls,
    dragListener: !expanded,
    dragConstraints: { top: 0, bottom: 0 },
    dragElastic: { top: expanded ? 0.08 : 0.35, bottom: 0.65 },
    onDragStart: () => {
      backdropPointerDownRef.current = false;
    },
    onDrag: (
      _e: MouseEvent | TouchEvent | PointerEvent,
      info: { offset: { y: number } }
    ) => {
      if (Math.abs(info.offset.y) > 5) {
        lastDragMovedAtRef.current = Date.now();
      }
    },
    onDragEnd: handleDragEnd,
    initial: { y: '100%', scale: 0.96, opacity: 0.92 },
    animate: {
      y: 0,
      scale: 1,
      opacity: 1,
      height: expanded ? expandedPxHeight : 'auto',
    },
    exit: { y: '105%', scale: 0.96, opacity: 0.9 },
    transition: SPRING_SHEET_BOUNCE,
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    'data-testid': testId,
    className: `w-full ${maxWidthClass} ${
      expanded
        ? 'max-h-[96dvh] rounded-t-[28px] sm:rounded-[34px]'
        : 'max-h-[60dvh] sm:max-h-[68dvh] rounded-t-[34px] sm:rounded-[34px]'
    } shadow-2xl ${panelClassName} flex flex-col overflow-hidden`,
  };

  const sheetInner = (
    <>
      {/* Draggable Handle + Optional Header */}
      <div
        onPointerDown={handleHeaderPointerDown}
        className="shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
      >
        <div
          onClick={() => {
            if (Date.now() - lastDragEndedAtRef.current < 260) return;
            setExpanded((prev) => !prev);
          }}
          className="pt-3 pb-2 flex justify-center"
          aria-hidden="true"
        >
          <div className="w-11 h-1.5 rounded-full bg-[#003F2F]/22 transition-colors hover:bg-[#003F2F]/35" />
        </div>
        {header && <div className="px-5 pb-3">{header}</div>}
      </div>

      {/* Scrollable strictly when full-screen expanded; half-screen drags the whole sheet instead */}
      <div
        ref={bodyRef}
        data-sheet-body=""
        data-expanded={expanded ? 'true' : 'false'}
        onPointerDownCapture={(e) => {
          const target = e.target as HTMLElement | null;
          if (!expanded && target?.closest('input, textarea, select, option, [data-horizontal-scroll]')) {
            e.stopPropagation();
          }
        }}
        onDragStartCapture={(e) => {
          if ((e.target as HTMLElement | null)?.tagName === 'IMG') {
            e.preventDefault();
          }
        }}
        onClickCapture={(e) => {
          if (Date.now() - lastDragMovedAtRef.current < 240) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        className={`${bodyClassName} select-none`}
        style={
          expanded
            ? { overflowY: 'auto', touchAction: 'pan-y', overscrollBehaviorY: 'contain' }
            : { overflowY: 'hidden', touchAction: 'none', overscrollBehaviorY: 'none' }
        }
      >
        {children}
      </div>

      {footer && <div className="shrink-0">{footer}</div>}
    </>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.16 } }}
          onPointerDown={(e) => {
            backdropPointerDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (
              backdropPointerDownRef.current &&
              e.target === e.currentTarget &&
              Date.now() - lastDragEndedAtRef.current > 260
            ) {
              onClose();
            }
            backdropPointerDownRef.current = false;
          }}
          className={`fixed inset-0 ${zIndexClass} glass-overlay touch-none overscroll-none flex items-end sm:items-center justify-center p-0 sm:p-4`}
        >
          {asForm ? (
            <motion.form {...sharedPanelProps} onSubmit={onSubmit}>
              {sheetInner}
            </motion.form>
          ) : (
            <motion.div {...sharedPanelProps}>{sheetInner}</motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface BouncyZoomLightboxProps {
  open: boolean;
  src?: string;
  alt: string;
  onClose: () => void;
}

const SPRING_GRAVITY_CENTER = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 14,
  mass: 0.78,
};

/**
 * Full-screen image zoom overlay with free 2D drag panning anywhere and gravitational
 * elastic spring snap-back into the center of the screen upon release.
 */
export const BouncyZoomLightbox: React.FC<BouncyZoomLightboxProps> = ({
  open,
  src,
  alt,
  onClose,
}) => {
  useBodyScrollLock(open && Boolean(src));
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateZ = useTransform(x, [-240, 0, 240], [-9, 0, 9]);
  const rotateX = useTransform(y, [-240, 0, 240], [8, 0, -8]);
  const pullScale = useTransform([x, y], ([vx, vy]: number[]) => {
    const dist = Math.hypot(vx, vy);
    return Math.max(0.84, 1 - dist / 1400);
  });

  const dragContainerRef = useRef<HTMLDivElement | null>(null);
  const dragHapticRef = useRef<DragHapticHandle | null>(null);
  const hapticStepRef = useRef(0);
  const draggedRecentlyRef = useRef(false);

  useEffect(() => {
    if (!open || !src) return;
    x.set(0);
    y.set(0);
    const handle = attachIosDragHaptic(dragContainerRef.current);
    dragHapticRef.current = handle;
    return () => {
      handle.destroy();
      if (dragHapticRef.current === handle) dragHapticRef.current = null;
    };
  }, [open, src, x, y]);

  return (
    <AnimatePresence>
      {open && src && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.16 } }}
          onClick={(e) => {
            e.stopPropagation();
            if (!draggedRecentlyRef.current) onClose();
          }}
          className="fixed inset-0 z-[105] bg-black/88 backdrop-blur-xl touch-none overscroll-none select-none flex items-center justify-center p-4 overflow-hidden"
        >
          <motion.div
            ref={dragContainerRef}
            drag
            dragConstraints={{ left: -240, right: 240, top: -300, bottom: 300 }}
            dragElastic={0.85}
            style={{ x, y, rotateZ, rotateX, scale: pullScale, touchAction: 'none' }}
            initial={{ scale: 0.84, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.84, opacity: 0 }}
            transition={SPRING_BOUNCY}
            whileDrag={{ cursor: 'grabbing', scale: 1.04 }}
            onDragStart={() => {
              draggedRecentlyRef.current = true;
              hapticStepRef.current = 0;
            }}
            onDrag={(_e, info) => {
              const dist = Math.hypot(info.offset.x, info.offset.y);
              if (dist > 4) draggedRecentlyRef.current = true;
              const step = Math.floor(dist / 48);
              if (step > hapticStepRef.current) {
                hapticStepRef.current = step;
                dragHapticRef.current?.trigger();
                if (!isIosDevice()) triggerDeviceHaptic(18);
              }
            }}
            onDragEnd={(_e, info) => {
              dragHapticRef.current?.trigger();
              if (!isIosDevice()) triggerDeviceHaptic(22);
              animate(x, 0, { ...SPRING_GRAVITY_CENTER, velocity: info.velocity.x });
              animate(y, 0, { ...SPRING_GRAVITY_CENTER, velocity: info.velocity.y });
              setTimeout(() => {
                draggedRecentlyRef.current = false;
              }, 160);
            }}
            onClick={(e) => e.stopPropagation()}
            data-testid="zoom-gravity-wrapper"
            className="cursor-grab active:cursor-grabbing max-w-full max-h-[82dvh] flex items-center justify-center"
          >
            <ShimmerImage
              src={src || null}
              alt={alt}
              draggable={false}
              loading="eager"
              wrapperClassName="max-w-full max-h-[82dvh] rounded-3xl flex items-center justify-center"
              loadingClassName="w-64 h-64 sm:w-80 sm:h-80"
              className="max-w-full max-h-[82dvh] rounded-3xl object-contain shadow-2xl pointer-events-none select-none"
            />
          </motion.div>

          <BouncyButton
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Fermer zoom"
            className="fixed top-5 end-5 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-md flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </BouncyButton>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

