import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { isAndroidDevice } from './utils/haptics';
import { unlockSoundEngine } from './utils/soundFx';

if (typeof document !== 'undefined' && isAndroidDevice()) {
  document.documentElement.classList.add('is-android');
}

if (typeof window !== 'undefined') {
  const primeAudioOnce = () => {
    unlockSoundEngine();
  };
  window.addEventListener('pointerdown', primeAudioOnce, { capture: true, passive: true, once: true });
  window.addEventListener('touchstart', primeAudioOnce, { capture: true, passive: true, once: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
