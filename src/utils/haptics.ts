let iosSwitchLabelEl: HTMLLabelElement | null = null;

function ensureIosSwitchControl(): HTMLLabelElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (iosSwitchLabelEl && document.body.contains(iosSwitchLabelEl)) {
    return iosSwitchLabelEl;
  }

  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.position = 'fixed';
  label.style.top = '-9999px';
  label.style.left = '-9999px';
  label.style.width = '1px';
  label.style.height = '1px';
  label.style.opacity = '0.001';
  label.style.pointerEvents = 'none';
  label.style.overflow = 'hidden';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');

  label.appendChild(input);
  document.body.appendChild(label);
  iosSwitchLabelEl = label;
  return iosSwitchLabelEl;
}

/**
 * Triggers real physical device vibration synchronously inside user gestures.
 * Uses Web Vibration API on Android and Safari 18+ `<input switch>` Taptic trigger on iOS.
 */
export function triggerDeviceHaptic(pattern: number | number[] = 16): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return Boolean(navigator.vibrate(pattern));
    }
    const label = ensureIosSwitchControl();
    if (label) {
      label.click();
      return true;
    }
  } catch {
    // ignore unsupported device haptic APIs
  }
  return false;
}

export function stopDeviceHaptic(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  } catch {
    // ignore
  }
}
