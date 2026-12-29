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

function hasNativeSwitchSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('input') as HTMLInputElement & { switch?: boolean };
    probe.type = 'checkbox';
    probe.setAttribute('switch', '');
    return 'switch' in probe && probe.switch === true;
  } catch {
    return false;
  }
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
  input.setAttribute('style', 'display: none !important');

  label.appendChild(input);
  document.body.appendChild(label);
  pulseLabelEl = label;
  pulseInputEl = input;
  return pulseLabelEl;
}

/**
 * Triggers real physical device vibration synchronously inside user gestures.
 * Uses Android/Chromium `navigator.vibrate(pattern)` natively and pulses an
 * iOS Safari `<label><input type="checkbox" switch /></label>` within Safari's
 * gesture activation window on older iOS versions where imperative label clicks work.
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

    clearPulseTimers();

    const segments = Array.isArray(pattern) ? pattern : [pattern];
    if (segments.length === 0) return false;

    // Schedule pulses within Safari's ~820ms transient user-activation click grant.
    const pulseOffsets: number[] = [];
    let cursorMs = 0;
    const PULSE_STEP_MS = 28;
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

const dragInstances = new WeakMap<HTMLElement, DragHapticHandle>();

/**
 * Attaches an invisible 400%-wide `<input type="checkbox" switch>` beneath the user's
 * touching finger on draggable controls (Cart confirm slider & Receipt tear ticket).
 * Flipping `left` between `-14%` and `-286%` forces UIKit's native switch under the
 * active finger to emit physical Taptic Engine bumps across drag thresholds on iOS.
 */
export function attachIosDragHaptic(
  element: HTMLElement | null | undefined,
  options: DragHapticOptions = {}
): DragHapticHandle {
  const noop = () => {};
  if (!element || typeof window === 'undefined' || !isIosDevice() || !hasNativeSwitchSupport()) {
    return { trigger: noop, setDisabled: noop, destroy: noop };
  }

  const existing = dragInstances.get(element);
  if (existing) {
    existing.setDisabled(Boolean(options.disabled));
    return existing;
  }

  const prevInlinePosition = element.style.position;
  const madeRelative = getComputedStyle(element).position === 'static';
  if (madeRelative) {
    element.style.position = 'relative';
  }

  const track = document.createElement('div');
  track.setAttribute('data-haptic-drag', '');
  track.setAttribute('aria-hidden', 'true');
  Object.assign(track.style, {
    position: 'absolute',
    inset: '0',
    borderRadius: 'inherit',
    overflow: 'clip',
    pointerEvents: 'none',
    opacity: '0.01',
    zIndex: '25',
  });

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  Object.assign(input.style, {
    position: 'absolute',
    margin: '0',
    top: '0',
    left: '-14%',
    width: '400%',
    height: '100%',
    direction: 'ltr',
    pointerEvents: options.disabled ? 'none' : 'auto',
    touchAction: 'none',
  });
  input.style.setProperty('-webkit-tap-highlight-color', 'transparent');

  track.appendChild(input);
  element.appendChild(track);

  const controller = new AbortController();
  const { signal } = controller;
  let gesture: AbortController | undefined;
  let started = 0;
  let startX = 0;
  let startY = 0;
  let moved = false;
  let side = false;
  let flipped = false;
  let disabled = Boolean(options.disabled);
  let timer: number | undefined;
  let frame = 0;

  function setSide(right: boolean) {
    side = right;
    input.style.left = right ? '-286%' : '-14%';
  }

  function cancel() {
    gesture?.abort();
    gesture = undefined;
    window.clearTimeout(timer);
    timer = undefined;
  }

  function flip() {
    timer = undefined;
    if (!gesture || disabled) return;
    setSide(!side);
    void input.getBoundingClientRect();
    flipped = true;
  }

  function start(event: TouchEvent) {
    if (disabled || !event.isTrusted || event.touches.length !== 1) return;
    cancel();
    cancelAnimationFrame(frame);
    input.removeAttribute('switch');
    input.setAttribute('switch', '');
    setSide(input.checked);
    started = performance.now();
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
    moved = false;
    flipped = false;

    gesture = new AbortController();
    const cancelOpts = { signal: gesture.signal, capture: true, passive: true };
    document.addEventListener('touchstart', cancel, cancelOpts);
    document.addEventListener('visibilitychange', cancel, cancelOpts);
    window.addEventListener('blur', cancel, cancelOpts);
  }

  function move(event: TouchEvent) {
    if (!gesture || moved || event.touches.length !== 1) return;
    const dx = Math.abs(event.touches[0].clientX - startX);
    const dy = Math.abs(event.touches[0].clientY - startY);
    if (dx > 6 || dy > 6) {
      moved = true;
    }
  }

  function trigger() {
    if (disabled || !gesture || timer !== undefined) return;
    const wait = 180 - (performance.now() - started);
    if (wait > 0) {
      timer = window.setTimeout(flip, wait);
    } else {
      flip();
    }
  }

  function end(event: TouchEvent) {
    const isQuickTap = Boolean(gesture && event.type === 'touchend' && !moved && !flipped);
    const didMove = Boolean(gesture && event.type === 'touchend' && (flipped || moved));

    if (!didMove && !isQuickTap) {
      if (event.cancelable) event.preventDefault();
      input.removeAttribute('switch');
    }

    cancel();
    cancelAnimationFrame(frame);

    if (isQuickTap) {
      options.onTap?.();
    }

    frame = requestAnimationFrame(() => {
      input.setAttribute('switch', '');
      setSide(input.checked);
    });
  }

  const stopInputBubble = (event: MouseEvent) => {
    event.stopPropagation();
  };

  input.addEventListener('click', stopInputBubble, { signal });
  input.addEventListener('touchstart', start, { passive: true, signal });
  input.addEventListener('touchmove', move, { passive: true, signal });
  input.addEventListener('touchend', end, { passive: false, signal });
  input.addEventListener('touchcancel', end, { passive: false, signal });

  const handle: DragHapticHandle = {
    trigger,
    setDisabled(nextDisabled: boolean) {
      disabled = nextDisabled;
      input.style.pointerEvents = nextDisabled ? 'none' : 'auto';
      if (nextDisabled) cancel();
    },
    destroy() {
      if (signal.aborted) return;
      controller.abort();
      cancel();
      cancelAnimationFrame(frame);
      track.remove();
      if (madeRelative && element.style.position === 'relative') {
        element.style.position = prevInlinePosition;
      }
      dragInstances.delete(element);
    },
  };

  dragInstances.set(element, handle);
  return handle;
}
