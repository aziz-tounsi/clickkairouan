let pulseLabelEl: HTMLLabelElement | null = null;
let pulseInputEl: HTMLInputElement | null = null;
let activePulseTimers: number[] = [];

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent);
}

function clearPulseTimers(): void {
  if (activePulseTimers.length === 0) return;
  for (const id of activePulseTimers) {
    window.clearTimeout(id);
  }
  activePulseTimers = [];
}

function ensurePulseSwitchLabel(): HTMLLabelElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (pulseLabelEl && pulseInputEl && document.body.contains(pulseLabelEl)) {
    return pulseLabelEl;
  }

  const id = 'clickairouan-haptic-pulse';
  const label = document.createElement('label');
  label.htmlFor = id;
  label.setAttribute('aria-hidden', 'true');
  label.tabIndex = -1;
  Object.assign(label.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '1px',
    height: '1px',
    opacity: '0.001',
    pointerEvents: 'none',
    overflow: 'hidden',
    zIndex: '-1',
  });

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id;
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  // Keep rendered with minimal opacity (never display:none or visibility:hidden) so iOS Safari can pulse the switch.
  Object.assign(input.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '2px',
    height: '2px',
    margin: '0',
    opacity: '0.001',
    pointerEvents: 'none',
  });

  label.appendChild(input);
  document.body.appendChild(label);
  pulseLabelEl = label;
  pulseInputEl = input;
  return pulseLabelEl;
}

let lastDragBuzzAt = 0;

/**
 * Triggers real physical device vibration synchronously inside user gestures.
 * Uses Android/Chromium `navigator.vibrate(pattern)` natively and pulses an
 * iOS Safari `<label><input type="checkbox" switch /></label>` within Safari's
 * gesture activation window on iOS builds where label clicks trigger Taptic feedback.
 */
export function triggerDeviceHaptic(pattern: number | number[] = 32): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return Boolean(navigator.vibrate(pattern));
    }

    if (!isIosDevice()) {
      return false;
    }

    const label = ensurePulseSwitchLabel();
    if (!label) return false;

    const segments = Array.isArray(pattern) ? pattern : [pattern];
    if (segments.length === 0) return false;

    // Single quick pulse avoids canceling any active burst timer unnecessarily.
    if (segments.length === 1 && segments[0] <= 60) {
      if (segments[0] <= 0) return false;
      label.click();
      return true;
    }

    clearPulseTimers();

    // Schedule pulses within Safari's transient user-activation window.
    const pulseOffsets: number[] = [];
    let cursorMs = 0;
    const PULSE_STEP_MS = 32;
    const MAX_WINDOW_MS = 820;

    for (let i = 0; i < segments.length; i++) {
      const dur = Math.max(0, Number(segments[i]) || 0);
      if (i % 2 === 0 && dur > 0) {
        if (dur <= 60) {
          if (cursorMs <= MAX_WINDOW_MS) pulseOffsets.push(cursorMs);
        } else {
          const end = Math.min(cursorMs + dur, MAX_WINDOW_MS);
          for (let t = cursorMs; t < end; t += PULSE_STEP_MS) {
            pulseOffsets.push(t);
          }
        }
      }
      cursorMs += dur;
      if (cursorMs > MAX_WINDOW_MS) break;
    }

    if (pulseOffsets.length === 0) return false;

    if (pulseOffsets[0] === 0) {
      label.click();
    }

    for (let i = pulseOffsets[0] === 0 ? 1 : 0; i < pulseOffsets.length; i++) {
      const delay = pulseOffsets[i];
      const timerId = window.setTimeout(() => {
        pulseLabelEl?.click();
      }, delay);
      activePulseTimers.push(timerId);
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Throttled continuous tick used while dragging sliders or pulling the thermal receipt
 * so steady motion emits rapid tactile pulses without overlapping/canceling active pulses.
 */
export function triggerDragHapticTick(minIntervalMs = 36, durationMs = 26): boolean {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastDragBuzzAt < minIntervalMs) {
    return false;
  }
  lastDragBuzzAt = now;
  return triggerDeviceHaptic(durationMs);
}

export function stopDeviceHaptic(): void {
  clearPulseTimers();
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  } catch {
    // ignore
  }
}

interface TapAttachmentState {
  updateDisabled: (disabled: boolean) => void;
  destroy: () => void;
}

const tapInstances = new WeakMap<HTMLElement, TapAttachmentState>();

/**
 * Overlays a transparent `<label>` backed by a native `<input type="checkbox" switch>`
 * directly inside interactive elements on iOS Safari so physical taps toggle a real
 * WebKit switch control (working across iOS 17.4 through iOS 26.5+/27+).
 * Does nothing on non-iOS browsers so scroll/layout behavior stays untouched.
 */
export function attachIosTapHaptic(
  element: HTMLElement | null | undefined,
  disabled = false
): () => void {
  if (!element || typeof window === 'undefined' || !isIosDevice()) {
    return () => {};
  }

  const existing = tapInstances.get(element);
  if (existing) {
    existing.updateDisabled(disabled);
    return existing.destroy;
  }

  const prevInlinePosition = element.style.position;
  const madeRelative = getComputedStyle(element).position === 'static';
  if (madeRelative) {
    element.style.position = 'relative';
  }

  const label = document.createElement('label');
  label.setAttribute('data-haptic-trigger', '');
  label.setAttribute('aria-hidden', 'true');
  Object.assign(label.style, {
    position: 'absolute',
    inset: '0',
    borderRadius: 'inherit',
    overflow: 'hidden',
    touchAction: 'manipulation',
    cursor: 'inherit',
    zIndex: '20',
    pointerEvents: disabled ? 'none' : 'auto',
  });
  label.style.setProperty('-webkit-tap-highlight-color', 'transparent');

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  input.disabled = disabled;
  input.setAttribute('aria-hidden', 'true');
  // Keep rendered with 0.001 alpha (neither display:none nor visibility:hidden) for iOS 26.5+.
  Object.assign(input.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    width: '1px',
    height: '1px',
    margin: '0',
    opacity: '0.001',
    pointerEvents: 'none',
  });

  const stopInputBubble = (event: MouseEvent) => {
    event.stopPropagation();
  };
  input.addEventListener('click', stopInputBubble);

  label.appendChild(input);
  element.appendChild(label);

  const state: TapAttachmentState = {
    updateDisabled(nextDisabled: boolean) {
      input.disabled = nextDisabled;
      label.style.pointerEvents = nextDisabled ? 'none' : 'auto';
    },
    destroy() {
      input.removeEventListener('click', stopInputBubble);
      label.remove();
      if (madeRelative && element.style.position === 'relative') {
        element.style.position = prevInlinePosition;
      }
      tapInstances.delete(element);
    },
  };

  tapInstances.set(element, state);
  return state.destroy;
}

export interface DragHapticHandle {
  trigger: () => void;
  setDisabled: (disabled: boolean) => void;
  destroy: () => void;
}

export interface DragHapticOptions {
  disabled?: boolean;
  onTap?: () => void;
}

/**
 * Provides non-blocking haptic pulses during drag interactions without placing an
 * interactive native `<input switch>` overlay on top of draggable controls (which
 * intercepts UIKit touch gestures and freezes drag movement on iOS Safari).
 */
export function attachIosDragHaptic(
  element: HTMLElement | null | undefined,
  options: DragHapticOptions = {}
): DragHapticHandle {
  const noop = () => {};
  if (!element || typeof window === 'undefined') {
    return { trigger: noop, setDisabled: noop, destroy: noop };
  }

  let disabled = Boolean(options.disabled);
  return {
    trigger() {
      if (!disabled) {
        triggerDragHapticTick(34, 24);
      }
    },
    setDisabled(nextDisabled: boolean) {
      disabled = nextDisabled;
    },
    destroy: noop,
  };
}
