let iosSwitchInputEl: HTMLInputElement | null = null;

function ensureIosSwitchControl(): HTMLInputElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (iosSwitchInputEl && document.body.contains(iosSwitchInputEl)) {
    return iosSwitchInputEl;
  }

  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.position = 'fixed';
  label.style.top = '0';
  label.style.left = '0';
  label.style.width = '1px';
  label.style.height = '1px';
  label.style.opacity = '0.001';
  label.style.zIndex = '-1';
  label.style.overflow = 'hidden';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');

  label.appendChild(input);
  document.body.appendChild(label);
  iosSwitchInputEl = input;
  return iosSwitchInputEl;
}

/**
 * Triggers real physical device vibration synchronously inside user gestures.
 * Uses Android Chrome Web Vibration API (`navigator.vibrate`) or iOS 18+ Safari `<input switch>` Taptic trigger.
 */
export function triggerDeviceHaptic(pattern: number | number[] = 32): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return Boolean(navigator.vibrate(pattern));
    }
    const input = ensureIosSwitchControl();
    if (input) {
      input.click();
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
