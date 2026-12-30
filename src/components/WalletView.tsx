import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  Bell,
  BellRing,
  Cake,
  Check,
  ChevronRight,
  Coffee,
  CreditCard,
  Flame,
  Gift,
  Heart,
  Info,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  RotateCcw,
  ScanLine,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type {
  AppLang,
  LoyaltyConfig,
  LoyaltyMember,
  LoyaltyNotification,
  StoreConfig,
} from '../types';
import { BackButton, BouncyBottomSheet, BouncyButton, RollingNumber, SPRING_BOUNCY, SPRING_SMOOTH } from './Bouncy';
import { ShimmerImage } from './Skeletons';
import { useT } from '../i18n';
import { triggerDeviceHaptic } from '../utils/haptics';
import {
  fetchLoyaltyMember,
  reportMemberProximity,
  requestNativeWalletPass,
  saveLocalLoyaltyMember,
  subscribeWebPush,
  updateLoyaltyMember,
  type LoyaltyBirthdayStatus,
} from '../services/menuApi';

interface WalletViewProps {
  store: StoreConfig;
  lang: AppLang;
  loyaltyConfig: LoyaltyConfig;
  member: LoyaltyMember | null;
  notifications: LoyaltyNotification[];
  birthdayStatus?: LoyaltyBirthdayStatus | null;
  justAwardedStamp?: boolean;
  onSessionUpdate: (payload: {
    member: LoyaltyMember | null;
    loyaltyConfig?: LoyaltyConfig;
    notifications?: LoyaltyNotification[];
    birthdayStatus?: LoyaltyBirthdayStatus | null;
  }) => void;
  onOpenAuth: () => void;
  onOpenBrowseFavorites?: () => void;
  onBack: () => void;
}

const AppleLogoSvg = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0">
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
  </svg>
);

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function isFinderModule(r: number, c: number, n: number): number {
  if (r < 7 && c < 7) return 0; // Top-left finder
  if (r < 7 && c >= n - 7) return 1; // Top-right finder
  if (r >= n - 7 && c < 7) return 2; // Bottom-left finder
  return -1;
}

/**
 * Candour-inspired 60fps Canvas Sand QR Animation:
 * 1) Displays crisp QR briefly
 * 2) Crumbles randomly downward like fine black sand piling at the bottom (with tilted finder blocks)
 * 3) Pauses briefly in sand pile at bottom
 * 4) Smoothly lifts & reconstructs from blur into the exact razor-sharp scannable QR code
 */
const SandQrCanvas: React.FC<{ value: string; size?: number; animKey?: string | number }> = ({
  value,
  size = 180,
  animKey = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const qrMatrix = useMemo(() => {
    const qr = QRCode.create(value || 'CLICKAIROUAN', { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    const cells: Array<{
      r: number;
      c: number;
      delay: number;
      vx0: number;
      vy0: number;
      rotVel: number;
      restitution: number;
      pileYNorm: number;
      pileXNorm: number;
      swirlArc: number;
      isGoldenGrain: boolean;
    }> = [];

    const colCounts = new Array(n).fill(0);
    const rawCells: Array<{ r: number; c: number }> = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.modules.data[r * n + c] && isFinderModule(r, c, n) === -1) {
          rawCells.push({ r, c });
        }
      }
    }

    rawCells.forEach((cell, idx) => {
      const targetCol = Math.max(
        0,
        Math.min(n - 1, cell.c + Math.round((pseudoRand(idx * 3 + 1) - 0.5) * 4.5))
      );
      colCounts[targetCol] += 1;
      const stackOffset = colCounts[targetCol] * 0.44;
      const wave = Math.sin((targetCol / n) * Math.PI * 2.4) * 0.035;
      const pileY = Math.max(0.56, 0.96 - (stackOffset / (n * 0.72)) * 0.30 + wave);
      const pileX = Math.max(0.03, Math.min(0.97, (targetCol + 0.5 + (pseudoRand(idx * 13 + 7) - 0.5) * 1.4) / n));

      cells.push({
        r: cell.r,
        c: cell.c,
        delay: (cell.r / n) * 0.22 + pseudoRand(idx * 7 + 5) * 0.26,
        vx0: (pseudoRand(idx * 17 + 9) - 0.5) * 0.72,
        vy0: -0.05 - pseudoRand(idx * 11 + 2) * 0.22,
        rotVel: (pseudoRand(idx * 23 + 4) - 0.5) * 11,
        restitution: 0.24 + pseudoRand(idx * 19 + 3) * 0.24,
        pileYNorm: pileY,
        pileXNorm: pileX,
        swirlArc: (pseudoRand(idx * 29 + 1) - 0.5) * 0.22,
        isGoldenGrain: pseudoRand(idx * 31 + 2) > 0.87,
      });
    });

    const finders = [
      { id: 0, r0: 0, c0: 0, tilt: -0.17, dropDelay: 0.14, targetXNorm: 0.21, targetYNorm: 0.79 },
      { id: 1, r0: 0, c0: n - 7, tilt: 0.19, dropDelay: 0.24, targetXNorm: 0.79, targetYNorm: 0.82 },
      { id: 2, r0: n - 7, c0: 0, tilt: -0.09, dropDelay: 0.32, targetXNorm: 0.5, targetYNorm: 0.84 },
    ];

    return { n, cells, finders, data: qr.modules.data };
  }, [value]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pad = Math.max(6, size * 0.045);
    const qrArea = size - pad * 2;
    const cellPx = qrArea / qrMatrix.n;

    // Pre-initialize real rigid-body state for each grain so collisions & bounce are frame-accurate
    const bodies = qrMatrix.cells.map((cell) => {
      const homeX = pad + (cell.c + 0.5) * cellPx;
      const homeY = pad + (cell.r + 0.5) * cellPx;
      const groundY = pad + cell.pileYNorm * qrArea;
      const targetX = pad + cell.pileXNorm * qrArea;
      return {
        homeX,
        homeY,
        groundY,
        targetX,
        x: homeX,
        y: homeY,
        vx: (targetX - homeX) * 1.15 + cell.vx0 * qrArea * 0.45,
        vy: cell.vy0 * qrArea,
        angle: 0,
        angVel: cell.rotVel,
        bounces: 0,
        settled: false,
        delay: cell.delay,
        restitution: cell.restitution,
        swirlArc: cell.swirlArc,
        isGolden: cell.isGoldenGrain,
      };
    });

    const fBodies = qrMatrix.finders.map((fd) => {
      const homeCx = pad + (fd.c0 + 3.5) * cellPx;
      const homeCy = pad + (fd.r0 + 3.5) * cellPx;
      return {
        fd,
        homeCx,
        homeCy,
        targetCx: pad + fd.targetXNorm * qrArea,
        targetCy: pad + fd.targetYNorm * qrArea,
        cx: homeCx,
        cy: homeCy,
        vx: 0,
        vy: 0,
        angle: 0,
        bounces: 0,
        shockwaved: false,
      };
    });

    const drawFinderBlock = (cx: number, cy: number, angle: number, scale = 1) => {
      const fSize = 7 * cellPx;
      ctx.save();
      ctx.translate(cx, cy);
      if (Math.abs(scale - 1) > 0.005) ctx.scale(scale, scale);
      ctx.rotate(angle);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-fSize / 2 - 1, -fSize / 2 - 1, fSize + 2, fSize + 2);
      ctx.fillStyle = '#0F1714';
      ctx.fillRect(-fSize / 2, -fSize / 2, fSize, fSize);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-fSize / 2 + cellPx, -fSize / 2 + cellPx, fSize - 2 * cellPx, fSize - 2 * cellPx);
      ctx.fillStyle = '#0F1714';
      ctx.fillRect(-fSize / 2 + 2 * cellPx, -fSize / 2 + 2 * cellPx, 3 * cellPx, 3 * cellPx);
      ctx.restore();
    };

    const drawCrispFullQr = () => {
      ctx.filter = 'none';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#0F1714';
      for (let r = 0; r < qrMatrix.n; r++) {
        for (let c = 0; c < qrMatrix.n; c++) {
          if (qrMatrix.data[r * qrMatrix.n + c]) {
            ctx.fillRect(
              pad + c * cellPx,
              pad + r * cellPx,
              Math.ceil(cellPx * 1.02),
              Math.ceil(cellPx * 1.02)
            );
          }
        }
      }
    };

    const GRAVITY = qrArea * 4.6;
    const TOTAL_MS = 3550;
    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;

    const stepPhysics = (tSec: number, dt: number) => {
      const simTime = tSec - 0.36;
      if (simTime <= 0) return;

      // Update heavy finder blocks + emit sand crater shockwaves on first floor bounce
      for (let f = 0; f < fBodies.length; f++) {
        const fb = fBodies[f];
        if (simTime < fb.fd.dropDelay || tSec >= 2.22) continue;
        if (fb.cy < fb.targetCy || fb.vy < 0) {
          fb.vy += GRAVITY * 1.12 * dt;
          fb.cx += ((fb.targetCx - fb.cx) * 3.8) * dt;
          fb.cy += fb.vy * dt;
          fb.angle += (fb.fd.tilt - fb.angle) * Math.min(1, dt * 6);
        }
        if (fb.cy >= fb.targetCy) {
          fb.cy = fb.targetCy;
          if (!fb.shockwaved) {
            fb.shockwaved = true;
            for (let j = 0; j < bodies.length; j++) {
              const b = bodies[j];
              const dx = b.x - fb.cx;
              const dy = b.y - fb.cy;
              const dist = Math.hypot(dx, dy);
              if (dist < qrArea * 0.28 && dist > 1) {
                b.settled = false;
                b.vx += (dx / dist) * qrArea * 0.55;
                b.vy -= qrArea * 0.38;
              }
            }
          }
          if (fb.bounces < 2 && Math.abs(fb.vy) > qrArea * 0.2) {
            fb.vy = -Math.abs(fb.vy) * 0.26;
            fb.bounces += 1;
          } else {
            fb.vy = 0;
            fb.angle = fb.fd.tilt;
          }
        }
      }

      if (tSec < 2.22) {
        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          if (simTime < b.delay || b.settled) continue;
          b.vy += GRAVITY * dt;
          b.vx *= Math.pow(0.84, dt * 10);
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += b.angVel * dt;

          // Keep grains inside QR wall boundaries (with wall ricochet!)
          if (b.x < pad + cellPx * 0.5) {
            b.x = pad + cellPx * 0.5;
            b.vx = Math.abs(b.vx) * 0.5;
          } else if (b.x > size - pad - cellPx * 0.5) {
            b.x = size - pad - cellPx * 0.5;
            b.vx = -Math.abs(b.vx) * 0.5;
          }

          if (b.y >= b.groundY) {
            b.y = b.groundY;
            if (b.bounces < 2 && Math.abs(b.vy) > qrArea * 0.22) {
              b.vy = -Math.abs(b.vy) * b.restitution;
              b.vx += (pseudoRand(i + b.bounces * 19) - 0.5) * qrArea * 0.28;
              b.angVel *= 0.65;
              b.bounces += 1;
            } else {
              b.vy = 0;
              b.vx = 0;
              b.angVel = 0;
              b.settled = true;
            }
          }
        }
      }
    };

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const tSec = elapsed / 1000;
      const dt = Math.min(0.032, Math.max(0.004, (now - prevTime) / 1000));
      prevTime = now;

      if (elapsed >= TOTAL_MS) {
        drawCrispFullQr();
        return;
      }

      ctx.filter = 'none';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);

      if (tSec < 0.36) {
        drawCrispFullQr();
        rafId = requestAnimationFrame(frame);
        return;
      }

      stepPhysics(tSec, dt);

      if (tSec > 2.22 && tSec < 3.42) {
        const reconProgress = (tSec - 2.22) / 1.2;
        const blurPx = (1 - easeInOutCubic(reconProgress)) * 2.4;
        ctx.filter = blurPx > 0.18 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
      } else {
        ctx.filter = 'none';
      }

      const isReconstructing = tSec >= 2.22;

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        let drawX = b.x;
        let drawY = b.y;
        let drawRot = b.angle;
        let alpha = 1;
        let streakH = 1;

        if (!isReconstructing) {
          const speedMag = Math.abs(b.vy);
          if (!b.settled && speedMag > qrArea * 0.45) {
            streakH = Math.min(2.2, 1 + (speedMag / (qrArea * 2.5)));
            alpha = 0.84;
          }
        } else {
          const localDelay = b.delay * 0.36;
          const riseT = Math.max(0, Math.min(1, (tSec - 2.22 - localDelay) / 0.82));
          const smoothE = easeInOutCubic(riseT);
          const arcX = Math.sin(riseT * Math.PI) * b.swirlArc * qrArea;
          drawX = b.x + (b.homeX - b.x) * smoothE + arcX;
          drawY = b.y + (b.homeY - b.y) * smoothE;
          drawRot = b.angle * (1 - smoothE);
          alpha = 0.72 + 0.28 * smoothE;
          streakH = 1 + (1 - smoothE) * Math.sin(riseT * Math.PI) * 0.65;
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(drawX, drawY);
        if (Math.abs(drawRot) > 0.01) ctx.rotate(drawRot);
        ctx.fillStyle = b.isGolden && tSec < 3.05 ? '#8C5B1A' : '#0F1714';
        const s = cellPx * 1.03;
        ctx.fillRect(-s / 2, (-s * streakH) / 2, s, s * streakH);
        ctx.restore();
      }

      for (let f = 0; f < fBodies.length; f++) {
        const fb = fBodies[f];
        if (!isReconstructing) {
          drawFinderBlock(fb.cx, fb.cy, fb.angle);
        } else {
          const riseT = Math.max(0, Math.min(1, (tSec - 2.26 - f * 0.07) / 0.82));
          const smoothE = easeInOutCubic(riseT);
          const cx = fb.cx + (fb.homeCx - fb.cx) * smoothE;
          const cy = fb.cy + (fb.homeCy - fb.cy) * smoothE;
          const angle = fb.angle * (1 - smoothE);
          const popScale = 1 + Math.sin(riseT * Math.PI) * 0.05;
          drawFinderBlock(cx, cy, angle, popScale);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [qrMatrix, size, animKey]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="block rounded-lg select-none"
      aria-label="QR Code Fidélité"
    />
  );
};

export const WalletView: React.FC<WalletViewProps> = ({
  store,
  lang,
  loyaltyConfig,
  member,
  notifications,
  birthdayStatus,
  justAwardedStamp = false,
  onSessionUpdate,
  onOpenAuth,
  onOpenBrowseFavorites,
  onBack,
}) => {
  const t = useT(lang);
  const WEEK_DAYS =
    lang === 'ar'
      ? ['إث', 'ثل', 'أر', 'خم', 'جم', 'سب', 'أح']
      : lang === 'en'
      ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
      : ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  const [activeCard, setActiveCard] = useState<'stamp' | 'streak' | 'birthday'>('stamp');
  const [swappingCard, setSwappingCard] = useState(false);
  const [leavingSwipe, setLeavingSwipe] = useState<{
    key: 'stamp' | 'streak' | 'birthday';
    dir: -1 | 1;
  } | null>(null);
  const cardSwipingRef = useRef(false);
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterSeconds, setCounterSeconds] = useState(30);
  const [qrAnimSeed, setQrAnimSeed] = useState(1);
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [showBackInfo, setShowBackInfo] = useState(false);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [walletStatusMsg, setWalletStatusMsg] = useState<string | null>(null);
  const [proximityArmed, setProximityArmed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ck_proximity_armed') === '1';
    } catch {
      return false;
    }
  });
  const [busyAction, setBusyAction] = useState<'apple' | 'google' | 'share' | null>(null);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [walletPassSheet, setWalletPassSheet] = useState<{
    platform: 'apple' | 'google';
    configured: boolean;
    hint: string;
    cardNumber: string;
  } | null>(null);

  const [formName, setFormName] = useState(member?.name || '');
  const [formBirthday, setFormBirthday] = useState(member?.birthday || '');
  const [formPhone, setFormPhone] = useState(member?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const qrPayload = member
    ? `CLICKAIROUAN:${member.id}:${member.cardNumber}`
    : `CLICKAIROUAN:GUEST:PREVIEW`;

  useEffect(() => {
    const onInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onInstallPrompt);
  }, []);

  useEffect(() => {
    if (!counterModalOpen) {
      setCounterSeconds(30);
      return;
    }
    setQrAnimSeed((k) => k + 1);
    const timer = setInterval(() => {
      setCounterSeconds((s) => (s <= 1 ? 30 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [counterModalOpen]);

  useEffect(() => {
    if (!member?.id) return;
    fetchLoyaltyMember(member.id).then((res) => {
      if (res) onSessionUpdate(res);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member?.id]);

  const stampsRequired = Math.max(4, Math.min(10, loyaltyConfig.stampsRequired || 10));
  const currentStamps = member?.stamps ?? 0;
  const currentPoints = member?.points ?? 0;
  const currentStreak = member?.weekStreak ?? 0;
  const weekCheckIns = useMemo(() => {
    if (member?.weekCheckIns?.length === 7) return member.weekCheckIns;
    return [false, false, false, false, false, false, false];
  }, [member]);

  const visibleNotifications = useMemo(
    () => notifications.filter((n) => n.type !== 'birthday'),
    [notifications]
  );
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const DECK_ORDER: Array<'stamp' | 'streak' | 'birthday'> = ['stamp', 'streak', 'birthday'];

  const handleSelectCard = (cardKey: 'birthday' | 'streak' | 'stamp') => {
    if (cardSwipingRef.current || cardKey === activeCard) return;
    triggerDeviceHaptic(12);
    setSwappingCard(true);
    setActiveCard(cardKey);
    setTimeout(() => setSwappingCard(false), 320);
  };

  const handleSwipeCardNext = (cardKey: 'birthday' | 'streak' | 'stamp', dir: -1 | 1) => {
    const idx = DECK_ORDER.indexOf(cardKey);
    const nextKey = DECK_ORDER[(idx + 1) % DECK_ORDER.length];
    cardSwipingRef.current = true;
    triggerDeviceHaptic([16, 28, 12]);
    setLeavingSwipe({ key: cardKey, dir });
    setSwappingCard(true);
    setActiveCard(nextKey);
    setTimeout(() => {
      setLeavingSwipe(null);
    }, 150);
    setTimeout(() => {
      setSwappingCard(false);
      cardSwipingRef.current = false;
    }, 340);
  };

  // Direct Native Apple / Google Wallet — navigates directly or opens visible Phone Pass Sheet
  const handleNativeWalletPass = async (platform: 'apple' | 'google') => {
    if (!member) {
      onOpenAuth();
      return;
    }
    setBusyAction(platform);
    try {
      const res = await requestNativeWalletPass(platform, member.id);
      if (platform === 'google' && res.configured && res.saveUrl) {
        window.location.assign(res.saveUrl);
        return;
      }
      if (platform === 'apple' && res.configured && res.passUrl) {
        window.location.assign(res.passUrl);
        return;
      }
      setWalletPassSheet({
        platform,
        configured: false,
        hint: res.hint,
        cardNumber: res.cardNumber || member.cardNumber,
      });
    } catch {
      setWalletPassSheet({
        platform,
        configured: false,
        hint:
          lang === 'ar'
            ? 'أضف البطاقة إلى الشاشة الرئيسية للوصول الفوري.'
            : lang === 'en'
            ? 'Add your loyalty card directly to your Home Screen.'
            : 'Ajoutez votre carte directement sur l’écran d’accueil de votre téléphone.',
        cardNumber: member.cardNumber,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareCardLink = async () => {
    if (!member) {
      onOpenAuth();
      return;
    }
    setBusyAction('share');
    const shareText = `${loyaltyConfig.cardTitle} — ${member.name} (${currentStamps}/${stampsRequired}) · ${window.location.origin}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${loyaltyConfig.cardTitle} — ${member.name}`,
          text: shareText,
          url: window.location.origin,
        });
        setWalletStatusMsg(lang === 'ar' ? 'تمت مشاركة بطاقتك.' : lang === 'en' ? 'Card link shared.' : 'Lien de votre carte partagé.');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setWalletStatusMsg(lang === 'ar' ? 'تم نسخ رابط بطاقتك.' : lang === 'en' ? 'Card link copied to clipboard.' : 'Lien de votre carte copié.');
      }
    } catch {
      // ignore user cancel
    } finally {
      setBusyAction(null);
      setTimeout(() => setWalletStatusMsg(null), 3500);
    }
  };

  const handleToggleBrowserNotifications = async () => {
    if (!member) {
      onOpenAuth();
      return;
    }
    const pushAlreadyGranted =
      typeof Notification !== 'undefined' && Notification.permission === 'granted';
    const nextEnabled = pushAlreadyGranted ? !member.notificationsEnabled : true;
    if (nextEnabled) {
      const pushRes = await subscribeWebPush(member.id);
      setWalletStatusMsg(
        pushRes.permission === 'denied'
          ? lang === 'ar'
            ? 'يرجى السماح بالإشعارات من إعدادات المتصفح.'
            : lang === 'en'
            ? 'Please allow notifications in browser settings.'
            : 'Autorisez les notifications dans les réglages du navigateur.'
          : t.walletPushEnabled
      );
    } else {
      setWalletStatusMsg(
        lang === 'ar' ? 'تم إيقاف التنبيهات مؤقتاً.' : lang === 'en' ? 'Alerts paused.' : 'Alertes mises en pause.'
      );
    }
    const updated = await updateLoyaltyMember(member.id, {
      notificationsEnabled: nextEnabled,
      markNotificationsRead: true,
    });
    if (updated) onSessionUpdate(updated);
    setTimeout(() => setWalletStatusMsg(null), 4000);
  };

  const handleEnableProximityAlerts = async () => {
    if (!member) {
      onOpenAuth();
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setWalletStatusMsg(t.walletProximityDenied);
      setTimeout(() => setWalletStatusMsg(null), 4000);
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      subscribeWebPush(member.id).catch(() => {});
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          localStorage.setItem('ck_proximity_armed', '1');
        } catch {
          // ignore storage quota errors
        }
        setProximityArmed(true);
        try {
          const prox = await reportMemberProximity({
            memberId: member.id,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          if (prox.triggered) {
            setWalletStatusMsg(t.walletProximityTriggered);
            const refreshed = await fetchLoyaltyMember(member.id);
            if (refreshed) onSessionUpdate(refreshed);
          } else {
            setWalletStatusMsg(t.walletProximityArmed);
          }
        } catch {
          setWalletStatusMsg(t.walletProximityArmed);
        }
        setTimeout(() => setWalletStatusMsg(null), 4500);
      },
      () => {
        setWalletStatusMsg(t.walletProximityDenied);
        setTimeout(() => setWalletStatusMsg(null), 4000);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) return;
    setSavingProfile(true);
    try {
      const res = await updateLoyaltyMember(member.id, {
        name: formName.trim() || member.name,
        birthday: formBirthday || undefined,
        phone: formPhone.trim() || undefined,
      });
      if (res) {
        onSessionUpdate(res);
        setShowProfileEdit(false);
        setWalletStatusMsg(
          lang === 'ar' ? 'تم تحديث الحساب.' : lang === 'en' ? 'Profile updated.' : 'Profil mis à jour.'
        );
        setTimeout(() => setWalletStatusMsg(null), 3500);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    saveLocalLoyaltyMember(null);
    onSessionUpdate({ member: null, notifications: [], birthdayStatus: null });
  };

  // Stacked Playing Cards order: background cards ordered back -> front above active card
  const orderedCards = useMemo(() => {
    const all: Array<'birthday' | 'streak' | 'stamp'> = ['birthday', 'streak', 'stamp'];
    const bg = all.filter((c) => c !== activeCard);
    return [...bg, activeCard];
  }, [activeCard]);

  return (
    <motion.div
      key="wallet-view"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={SPRING_SMOOTH}
      className="min-h-[100dvh] pb-28 max-w-md mx-auto px-4 pt-4 sm:pt-6 space-y-4"
    >
      {/* Top Wallet Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BackButton
            onClick={onBack}
            className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
            aria-label={t.backLabel}
          />
          <h1 className="font-serif-receipt text-[36px] leading-none text-[#121715] tracking-tight">
            {t.walletTitle}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <BouncyButton
            onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
            className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#121715] shadow-sm"
            aria-label={t.walletQrTitle}
          >
            <ScanLine className="w-4 h-4" />
          </BouncyButton>
          <BouncyButton
            onClick={() => {
              if (!member) {
                onOpenAuth();
              } else {
                setFormName(member.name);
                setFormBirthday(member.birthday || '');
                setFormPhone(member.phone || '');
                setShowProfileEdit(true);
              }
            }}
            className="w-9 h-9 rounded-full bg-[#121715] text-white flex items-center justify-center shadow-lg"
            aria-label={t.accountLabel}
          >
            <Plus className="w-4.5 h-4.5" />
          </BouncyButton>
        </div>
      </div>

      {/* Sub-header summary */}
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="flex flex-col leading-tight min-w-0">
          <span className="text-[11px] font-bold text-[#66706B] truncate">
            {t.walletMemberBadge}
          </span>
          <span className="text-[15px] font-black text-[#121715] inline-flex items-baseline gap-1 whitespace-nowrap">
            <RollingNumber value={currentPoints} className="font-extrabold text-[#121715]" />
            <span className="text-xs font-bold text-[#66706B]">{t.walletPointsLabel}</span>
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {member && onOpenBrowseFavorites && (
            <BouncyButton
              onClick={onOpenBrowseFavorites}
              className="px-2.5 py-1.5 rounded-full glass-card border border-[#6A1413]/15 text-[11px] font-bold text-[#6A1413] flex items-center gap-1 whitespace-nowrap"
            >
              <Heart className="w-3 h-3 fill-[#6A1413]" />
              <RollingNumber value={member.favorites?.length || 0} />
            </BouncyButton>
          )}
          <BouncyButton
            onClick={() => setShowOffersModal(true)}
            className="px-3 py-1.5 rounded-full glass-card border border-[#003F2F]/12 text-[11px] font-bold text-[#121715] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Tag className="w-3 h-3 text-[#BC7E34] shrink-0" />
            <span>{loyaltyConfig.offers?.length || 3} {t.walletOffersTitle}</span>
            <ChevronRight className="w-3 h-3 text-[#66706B] rtl:rotate-180 shrink-0" />
          </BouncyButton>
        </div>
      </div>

      {/* Explicit Status Feedback ONLY (No automatic birthday banner!) */}
      <AnimatePresence>
        {walletStatusMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
            transition={SPRING_BOUNCY}
            className="rounded-[20px] bg-[#003F2F] text-white p-3.5 shadow-lg flex items-center gap-3 border border-[#DFAF71]/30"
          >
            <ShieldCheck className="w-5 h-5 text-[#DFAF71] shrink-0" />
            <p className="text-xs font-semibold leading-snug text-white/95">{walletStatusMsg}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Guest Account Prompt */}
      {!member && (
        <motion.div
          data-testid="guest-connect-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[26px] p-4 bg-white/95 border-0 shadow-none space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-bold text-[#003F2F]">{t.walletConnectPromptTitle}</h2>
              <p className="text-[11px] text-[#66706B] leading-relaxed mt-0.5">
                {t.walletConnectPromptSubtitle}
              </p>
            </div>
          </div>
          <BouncyButton
            onClick={onOpenAuth}
            className="w-full py-3 px-4 rounded-full bg-[#003F2F] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#DFAF71]" />
            {t.walletConnectPromptBtn}
          </BouncyButton>
        </motion.div>
      )}

      {/* ============ FULL-SIZED STACKED PLAYING CARDS WALLET DECK (NO STATIC BLUR) ============ */}
      <div className="pt-14 pb-2">
        <div className="grid grid-cols-1 [&>*]:col-start-1 [&>*]:row-start-1 items-start relative">
          {orderedCards.map((cardKey, deckIdx) => {
            const isFocused = cardKey === activeCard;
            const isLeaving = leavingSwipe?.key === cardKey;
            const leaveDir = leavingSwipe?.key === cardKey ? leavingSwipe.dir : 0;
            const depth = orderedCards.length - 1 - deckIdx; // 0 = front active, 1 = middle, 2 = back
            const restY = -depth * 30;
            const restScale = 1 - depth * 0.045;
            const restRotate = isFocused ? 0 : depth === 1 ? -1.4 : 1.5;
            const storeLogoSrc =
              store.iconUrl || store.logoUrl || '/images/brand/clickairouan-icon.png';

            const storeLogoBadge = (
              <div className="w-11 h-11 rounded-full bg-[#FAF8F3]/95 p-1 shadow-[0_4px_12px_rgba(0,0,0,0.34)] border border-[#DFAF71]/45 flex items-center justify-center shrink-0">
                <ShimmerImage
                  src={storeLogoSrc}
                  alt={store.name}
                  loading="eager"
                  wrapperClassName="w-full h-full rounded-full"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
            );

            const sharedCardMotionProps = {
              drag: isFocused ? ('x' as const) : false,
              dragDirectionLock: true,
              dragConstraints: { left: 0, right: 0 },
              dragElastic: 0.46,
              dragSnapToOrigin: !isLeaving,
              onPointerDown: () => triggerDeviceHaptic(10),
              onClick: () => handleSelectCard(cardKey),
              onDrag: (_e: MouseEvent | TouchEvent | PointerEvent, info: { offset: { x: number } }) => {
                if (isFocused && Math.abs(info.offset.x) > 8) {
                  cardSwipingRef.current = true;
                }
              },
              onDragEnd: (
                _e: MouseEvent | TouchEvent | PointerEvent,
                info: { offset: { x: number }; velocity: { x: number } }
              ) => {
                if (!isFocused) return;
                if (Math.abs(info.offset.x) > 54 || Math.abs(info.velocity.x) > 300) {
                  handleSwipeCardNext(cardKey, info.offset.x < 0 ? -1 : 1);
                } else {
                  setTimeout(() => {
                    cardSwipingRef.current = false;
                  }, 80);
                }
              },
              animate: isLeaving
                ? {
                    x: leaveDir * 92,
                    y: restY + 12,
                    scale: restScale * 0.86,
                    rotate: leaveDir * 13,
                    opacity: 0.72,
                    filter: 'blur(5px)',
                  }
                : {
                    x: 0,
                    y: restY,
                    scale: restScale,
                    rotate: isFocused && swappingCard ? [restRotate - 2, 0] : restRotate,
                    opacity: 1,
                    filter: isFocused && swappingCard ? 'blur(2.5px)' : 'blur(0px)',
                  },
              whileDrag: { scale: restScale * 0.97, rotate: 0 },
              whileTap: { scale: restScale * 0.985 },
              transition: { type: 'spring' as const, stiffness: 300, damping: 24, mass: 0.95 },
            };

            if (cardKey === 'birthday') {
              return (
                <motion.div
                  key="card-birthday"
                  {...sharedCardMotionProps}
                  initial={{ opacity: 0, y: 36, rotate: -6, scale: 0.92 }}
                  style={{
                    zIndex: isFocused ? 30 : 10 + deckIdx,
                    transformOrigin: '50% 18%',
                    touchAction: 'pan-y',
                    background: 'linear-gradient(135deg, #560F0E 0%, #7B1918 52%, #B5752C 100%)',
                  }}
                  className="wallet-glint wallet-texture-noise wallet-card-bezel rounded-[28px] text-white cursor-pointer select-none shadow-[0_22px_48px_rgba(106,20,19,0.34)] border border-[#DFAF71]/35 p-5 min-h-[405px] flex flex-col justify-between overflow-hidden"
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none wallet-texture-lattice opacity-65"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {storeLogoBadge}
                      <div className="min-w-0">
                        <h3 className="font-serif-receipt text-[22px] leading-none wallet-embossed-dark truncate">
                          {t.walletCardBirthdayTitle}
                        </h3>
                        <p className="text-[9px] uppercase tracking-[0.16em] text-white/75 font-bold mt-0.5 truncate">
                          {t.walletCardBirthdaySub}
                        </p>
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <span className="block text-[9px] uppercase tracking-widest text-white/70 font-bold">
                        VIP
                      </span>
                      <span className="text-base font-extrabold leading-none">
                        {unreadCount > 0 ? `${unreadCount}` : 'CLUB'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 space-y-3" onClick={(e) => e.stopPropagation()}>
                    <div className="rounded-2xl bg-black/22 border border-white/15 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#DFAF71]">
                        <span>{t.walletNotificationsTitle}</span>
                        <span>{visibleNotifications.length}</span>
                      </div>
                      {visibleNotifications.length === 0 ? (
                        <p className="text-xs text-white/80">{t.walletNoNotifications}</p>
                      ) : (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar">
                          {visibleNotifications.slice(0, 3).map((n) => (
                            <div
                              key={n.id}
                              className="rounded-xl bg-white/12 px-3 py-2 text-[11px] border border-white/10"
                            >
                              <div className="font-bold text-[#DFAF71]">{n.title}</div>
                              <p className="text-white/85 mt-0.5 leading-snug">{n.message}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <BouncyButton
                      onClick={handleToggleBrowserNotifications}
                      className="w-full py-2.5 px-3.5 rounded-full bg-white text-[#6A1413] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      {member?.notificationsEnabled ? t.walletPushEnabled : t.walletPushEnableBtn}
                    </BouncyButton>

                    <BouncyButton
                      onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
                      className="w-full rounded-[20px] bg-white p-3 flex items-center gap-3 shadow-lg text-start"
                    >
                      <div className="w-16 h-16 shrink-0 rounded-lg overflow-hidden">
                        <SandQrCanvas value={qrPayload} size={64} animKey={`vip-${qrAnimSeed}-${activeCard}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                          {t.walletQrTitle}
                        </span>
                        <span className="block text-sm font-extrabold text-[#121715] truncate">
                          {member?.name || t.walletConnectPromptBtn}
                        </span>
                        <span className="font-mono-receipt text-xs font-bold text-[#BC7E34]">
                          {member?.cardNumber || '0000 0000 0000'}
                        </span>
                      </div>
                    </BouncyButton>
                  </div>
                </motion.div>
              );
            }

            if (cardKey === 'streak') {
              return (
                <motion.div
                  key="card-streak"
                  {...sharedCardMotionProps}
                  initial={{ opacity: 0, y: 36, rotate: 5, scale: 0.92 }}
                  style={{
                    zIndex: isFocused ? 30 : 10 + deckIdx,
                    transformOrigin: '50% 18%',
                    touchAction: 'pan-y',
                    background: 'linear-gradient(145deg, #F6C54D 0%, #DFAF71 50%, #B7772C 100%)',
                  }}
                  className="wallet-glint wallet-texture-noise wallet-card-bezel rounded-[28px] text-[#1A1612] cursor-pointer select-none shadow-[0_22px_48px_rgba(188,126,52,0.34)] border border-white/45 p-5 min-h-[405px] flex flex-col justify-between overflow-hidden"
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none wallet-texture-lattice-warm opacity-90"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute -right-12 -top-12 w-44 h-44 rounded-full border border-[#5C3723]/18 pointer-events-none"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute -right-6 -top-6 w-32 h-32 rounded-full border border-dashed border-[#5C3723]/15 pointer-events-none"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {storeLogoBadge}
                      <div className="min-w-0">
                        <h3 className="font-serif-receipt text-[22px] leading-none wallet-embossed-light truncate">
                          {t.walletCardStreakTitle}
                        </h3>
                        <p className="text-[9px] uppercase tracking-[0.16em] text-[#1A1612]/70 font-bold mt-0.5 truncate">
                          {t.walletCardStreakSub}
                        </p>
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <span className="block text-[9px] uppercase tracking-widest text-[#1A1612]/65 font-bold">
                        {t.walletVisitsLabel}
                      </span>
                      <span className="text-xl font-extrabold leading-none">
                        {member?.totalVisits ?? 0}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 space-y-4" onClick={(e) => e.stopPropagation()}>
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#1A1612]/65">
                        {currentStreak} / 7
                      </span>
                      <h4 className="font-serif-receipt text-[34px] leading-none text-[#1A1612] wallet-embossed-light">
                        {t.walletCardStreakTitle}
                      </h4>
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                      {WEEK_DAYS.map((day, idx) => {
                        const checked = weekCheckIns[idx];
                        const tiltDeg = [-14, 12, -8, 16, -11, 9, -6][idx % 7];
                        const pillSrc =
                          idx === 6 ? '/images/wallet/coffee-pill-gold.png' : '/images/wallet/coffee-pill-dark.png';
                        return (
                          <div key={idx} className="flex flex-col items-center gap-1.5">
                            <div
                              className={`w-10 h-11 rounded-t-[15px] rounded-b-[9px] flex items-center justify-center border transition-all relative ${
                                checked
                                  ? 'bg-[#1D1B18] border-[#FFF1D6]/40 shadow-md'
                                  : 'border-[#1D1B18]/25 bg-[#1D1B18]/[0.06]'
                              }`}
                            >
                              {checked ? (
                                <ShimmerImage
                                  src={pillSrc}
                                  alt=""
                                  aria-hidden="true"
                                  loading="eager"
                                  style={{ transform: `rotate(${tiltDeg}deg)` }}
                                  wrapperClassName="w-6 h-6 rounded-full"
                                  className="w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                                />
                              ) : (
                                <span className="text-[9px] font-black text-[#1A1612]/35">{idx + 1}</span>
                              )}
                            </div>
                            <span className="text-[10px] font-bold text-[#1A1612]/70">{day}</span>
                          </div>
                        );
                      })}
                    </div>

                    {(() => {
                      const weeklyGift =
                        loyaltyConfig?.weeklyGiftTitle ||
                        '1 Pâtisserie ou Espresso Offert (Défi 7/7)';
                      const weeklyDone =
                        currentStreak >= 7 ||
                        (Boolean(member?.weekGiftAwardedKey) &&
                          member?.weekGiftAwardedKey === member?.weekKey);
                      return (
                        <div
                          data-testid="weekly-streak-gift-pill"
                          className={`rounded-2xl px-3.5 py-2 flex items-center gap-2 text-[11px] font-bold ${
                            weeklyDone
                              ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                              : 'bg-[#1D1B18]/10 text-[#1A1612]/85'
                          }`}
                        >
                          <Gift className="w-4 h-4 shrink-0" />
                          <span className="flex-1 truncate">
                            {weeklyDone
                              ? t.walletWeeklyGiftUnlocked(weeklyGift)
                              : t.walletWeeklyGiftLabel(weeklyGift)}
                          </span>
                        </div>
                      );
                    })()}

                    <BouncyButton
                      onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
                      className="w-full rounded-[20px] bg-white p-3.5 flex items-center gap-3.5 shadow-md text-start"
                    >
                      <div className="w-20 h-20 shrink-0 rounded-lg overflow-hidden">
                        <SandQrCanvas value={qrPayload} size={80} animKey={`streak-${qrAnimSeed}-${activeCard}`} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div>
                          <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                            {t.walletMemberBadge}
                          </span>
                          <span className="block text-sm font-extrabold text-[#121715] truncate">
                            {member?.name || t.walletConnectPromptBtn}
                          </span>
                        </div>
                        <span dir="ltr" className="block font-mono-receipt text-xs font-bold text-[#121715]">
                          {member?.cardNumber || '0000 0000 0000'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold text-[#BC7E34] whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#F5BE42] shrink-0" />
                          <span>{t.walletQrHint}</span>
                        </span>
                      </div>
                    </BouncyButton>
                  </div>
                </motion.div>
              );
            }

            // Main Front Stamp Card (Full height, matches stacked cards seamlessly)
            return (
              <motion.div
                key="card-stamp"
                {...sharedCardMotionProps}
                initial={{ opacity: 0, y: 42, rotate: -4, scale: 0.92 }}
                style={{
                  zIndex: isFocused ? 30 : 10 + deckIdx,
                  transformOrigin: '50% 18%',
                  touchAction: 'pan-y',
                  background:
                    'linear-gradient(142deg, #003829 0%, #093024 45%, #3C2417 85%, #5C3723 100%)',
                }}
                className="wallet-glint wallet-texture-noise wallet-card-bezel rounded-[28px] text-[#FAF8F3] cursor-pointer select-none shadow-[0_24px_50px_rgba(0,40,30,0.38)] border border-[#DFAF71]/35 p-5 min-h-[405px] flex flex-col justify-between overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none wallet-texture-lattice opacity-75"
                />
                <div
                  aria-hidden="true"
                  className="absolute -right-12 -top-12 w-44 h-44 rounded-full border border-[#DFAF71]/18 pointer-events-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute -right-6 -top-6 w-32 h-32 rounded-full border border-dashed border-[#DFAF71]/15 pointer-events-none"
                />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {storeLogoBadge}
                    <div className="min-w-0">
                      <h3 className="font-serif-receipt text-[24px] leading-none wallet-embossed-dark truncate">
                        {loyaltyConfig.cardTitle || t.walletCardStampTitle}
                      </h3>
                      <p className="text-[9px] uppercase tracking-[0.16em] text-white/70 font-bold mt-0.5 truncate">
                        {loyaltyConfig.cardSubtitle || t.walletCardStampSub}
                      </p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <span className="block text-[9px] uppercase tracking-widest text-white/65 font-bold">
                      {t.walletPointsLabel}
                    </span>
                    <RollingNumber
                      value={currentPoints}
                      className="text-2xl font-extrabold leading-none text-[#FAF8F3]"
                    />
                  </div>
                </div>

                <div className="relative z-10 pt-3 space-y-3.5" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-[#DFAF71]/90">
                    <span>{t.walletStampsLabel}</span>
                    <div className="flex items-center gap-2">
                      <span
                        dir="ltr"
                        className="px-2 py-0.5 rounded-full bg-[#DFAF71]/20 border border-[#DFAF71]/35 text-[10px] font-extrabold text-[#DFAF71]"
                      >
                        {Math.min(100, Math.round((currentStamps / Math.max(1, stampsRequired)) * 100))}%
                      </span>
                      <span dir="ltr" className="font-mono-receipt text-xs text-white/90 inline-flex items-center gap-1">
                        <RollingNumber value={currentStamps} />
                        <span>/ {stampsRequired}</span>
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2.5">
                    {Array.from({ length: stampsRequired }, (_, idx) => {
                      const isStamped = idx < currentStamps;
                      const isNewest = justAwardedStamp && idx === currentStamps - 1;
                      const isLastFree = idx === stampsRequired - 1;
                      const isMilestone = isLastFree || idx === 4;
                      const sizeClass =
                        idx % 3 === 0 ? 'w-7 h-7' : idx % 3 === 1 ? 'w-6 h-6' : 'w-8 h-8';
                      const rotDeg = [-16, 14, -7, 19, -12, 8, -18, 11, -5, 15][idx % 10];
                      const beanSrc = isMilestone
                        ? '/images/wallet/coffee-pill-gold.png'
                        : '/images/wallet/coffee-pill-dark.png';

                      return (
                        <motion.div
                          key={idx}
                          initial={isNewest ? { scale: 2, rotate: -22, opacity: 0 } : false}
                          animate={
                            isStamped
                              ? {
                                  scale: isNewest ? [1.22, 0.94, 1] : 1,
                                  rotate: 0,
                                  opacity: 1,
                                }
                              : { scale: 1, opacity: 1 }
                          }
                          transition={SPRING_BOUNCY}
                          className={`aspect-square rounded-[15px] flex items-center justify-center relative ${
                            isStamped
                              ? 'bg-gradient-to-br from-[#F4D08F]/92 via-[#DFAF71]/88 to-[#A96D24]/92 shadow-[0_6px_14px_rgba(0,0,0,0.28)] border border-[#FFF4DC]/75'
                              : 'border border-dashed border-white/28 bg-white/[0.05] text-white/55'
                          }`}
                        >
                          {isStamped ? (
                            <ShimmerImage
                              src={beanSrc}
                              alt=""
                              aria-hidden="true"
                              loading="eager"
                              style={{ transform: `rotate(${rotDeg}deg)` }}
                              wrapperClassName="w-full h-full rounded-[15px] flex items-center justify-center"
                              className={`${sizeClass} object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.38)]`}
                            />
                          ) : (
                            <span className="text-[9px] font-extrabold uppercase tracking-wider">
                              {isLastFree ? 'FREE' : idx + 1}
                            </span>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>

                  <div className="text-xs text-white/90">
                    {loyaltyConfig.rewardTitle}
                  </div>

                  {/* White QR Strip with Arcade Sand-Drop Canvas */}
                  <BouncyButton
                    onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
                    className="w-full rounded-[20px] bg-white p-3.5 flex items-center gap-3.5 shadow-xl text-start"
                  >
                    <div className="w-20 h-20 shrink-0 rounded-lg overflow-hidden">
                      <SandQrCanvas value={qrPayload} size={80} animKey={`main-${qrAnimSeed}-${activeCard}`} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                          {t.walletMemberBadge}
                        </span>
                        <span className="block text-sm font-extrabold text-[#121715] truncate">
                          {member ? member.name : t.walletConnectPromptBtn}
                        </span>
                      </div>
                      <span dir="ltr" className="block font-mono-receipt text-xs font-bold text-[#121715]">
                        {member?.cardNumber || '0000 0000 0000'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold text-[#BC7E34] whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#BC7E34] shrink-0" />
                        <span>{t.walletQrHint}</span>
                      </span>
                    </div>
                  </BouncyButton>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      <p className="text-center text-[11px] font-medium text-[#66706B] -mt-1">
        {t.walletTapToCycle}
      </p>

      {/* Action Strip below Active Card */}
      <div className="flex items-center gap-2.5 pt-1">
        <BouncyButton
          onClick={() => {
            if (!member) {
              onOpenAuth();
            } else {
              setQrAnimSeed((s) => s + 1);
              setCounterModalOpen(true);
            }
          }}
          className="flex-1 py-3.5 px-5 rounded-full bg-[#4A2D1E] text-white font-bold text-xs shadow-lg shadow-[#4A2D1E]/25 flex items-center justify-center gap-2"
        >
          <QrCode className="w-4 h-4 text-[#DFAF71]" />
          {member ? t.walletQrTitle : t.walletConnectPromptBtn}
        </BouncyButton>

        <BouncyButton
          onClick={() => setQrAnimSeed((s) => s + 1)}
          className="w-11 h-11 rounded-full glass-card flex items-center justify-center text-[#003F2F] border border-[#003F2F]/15"
          aria-label={t.walletReplayQr}
          title={t.walletReplayQr}
        >
          <RotateCcw className="w-4 h-4" />
        </BouncyButton>

        <BouncyButton
          onClick={() => setShowBackInfo((b) => !b)}
          className={`w-11 h-11 rounded-full glass-card flex items-center justify-center text-[#003F2F] border ${
            showBackInfo ? 'border-[#003F2F] bg-white' : 'border-[#003F2F]/15'
          }`}
          aria-label="Info"
        >
          <Info className="w-4.5 h-4.5" />
        </BouncyButton>

        <BouncyButton
          onClick={handleShareCardLink}
          disabled={busyAction === 'share'}
          className="w-11 h-11 rounded-full glass-card flex items-center justify-center text-[#003F2F] border border-[#003F2F]/15"
          aria-label="Share"
        >
          <Share2 className="w-4.5 h-4.5" />
        </BouncyButton>
      </div>

      {/* Native Apple Wallet & Google Wallet Integration (No PNG fallback downloads) */}
      <div className="glass-card rounded-[26px] p-4 space-y-3 border border-[#003F2F]/12">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#66706B] flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[#003F2F]" />
            {t.walletNativeStatusTitle}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <BouncyButton
            onClick={() => handleNativeWalletPass('apple')}
            disabled={busyAction !== null}
            data-testid="apple-wallet-btn"
            style={{
              background:
                'linear-gradient(142deg, #003829 0%, #093024 48%, #3C2417 90%, #5C3723 100%)',
            }}
            className="wallet-glint wallet-texture-noise wallet-card-bezel relative overflow-hidden py-3 px-3 sm:px-4 rounded-full text-[#FAF8F3] text-[11px] sm:text-xs font-extrabold flex items-center justify-between gap-1.5 shadow-[0_12px_24px_rgba(0,40,30,0.28)] border border-[#DFAF71]/40"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none wallet-texture-lattice opacity-75"
            />
            <span className="relative z-10 flex items-center gap-1.5 min-w-0">
              <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/14 border border-[#DFAF71]/35 flex items-center justify-center shrink-0">
                <AppleLogoSvg />
              </span>
              <span className="whitespace-nowrap wallet-embossed-dark">
                {busyAction === 'apple' ? '...' : 'Apple Wallet'}
              </span>
            </span>
            <ChevronRight className="relative z-10 w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#DFAF71] shrink-0" />
          </BouncyButton>

          <BouncyButton
            onClick={() => handleNativeWalletPass('google')}
            disabled={busyAction !== null}
            data-testid="google-wallet-btn"
            style={{
              background: 'linear-gradient(135deg, #102B22 0%, #1F2429 52%, #4A2D1E 100%)',
            }}
            className="wallet-glint wallet-texture-noise wallet-card-bezel relative overflow-hidden py-3 px-3 sm:px-4 rounded-full text-[#FAF8F3] text-[11px] sm:text-xs font-extrabold flex items-center justify-between gap-1.5 shadow-[0_12px_24px_rgba(0,40,30,0.24)] border border-[#DFAF71]/35"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none wallet-texture-lattice opacity-65"
            />
            <span className="relative z-10 flex items-center gap-1.5 min-w-0">
              <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/12 border border-[#DFAF71]/35 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="4" fill="#4285F4" />
                  <rect x="3" y="8" width="18" height="4" fill="#FBBC05" />
                  <rect x="3" y="11" width="18" height="4" fill="#34A853" />
                  <rect x="3" y="14" width="18" height="5" rx="2.5" fill="#EA4335" />
                  <rect x="4" y="11" width="16" height="8" rx="3" fill="#FFFFFF" fillOpacity="0.16" />
                </svg>
              </span>
              <span className="whitespace-nowrap wallet-embossed-dark">
                {busyAction === 'google' ? '...' : 'Google Wallet'}
              </span>
            </span>
            <ChevronRight className="relative z-10 w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#DFAF71] shrink-0" />
          </BouncyButton>
        </div>

        {/* Closed-App Push Alerts Activation Bar */}
        <div
          data-testid="wallet-alerts-note"
          className="rounded-2xl bg-[#003F2F]/[0.05] p-3 flex items-center justify-between gap-2.5 border-0"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#003F2F]">{t.walletPushTitle}</div>
            <p className="text-[10px] text-[#66706B] leading-snug mt-0.5">{t.walletPushClosedHint}</p>
          </div>
          <BouncyButton
            onClick={handleToggleBrowserNotifications}
            className={`shrink-0 px-3 py-2 rounded-full text-[11px] font-extrabold ${
              member?.notificationsEnabled
                ? 'bg-[#61CE70]/25 text-[#003F2F]'
                : 'bg-[#003F2F] text-[#DFAF71]'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
          </BouncyButton>
        </div>

        {/* Cafe Proximity GPS Alerts Activation Bar */}
        <div
          data-testid="wallet-gps-note"
          className="rounded-2xl bg-[#DFAF71]/[0.11] p-3 flex items-center justify-between gap-2.5 border-0"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#003F2F]">{t.walletProximityTitle}</div>
            <p className="text-[10px] text-[#66706B] leading-snug mt-0.5">
              {proximityArmed ? t.walletProximityActive : t.walletProximityHint}
            </p>
          </div>
          <BouncyButton
            onClick={handleEnableProximityAlerts}
            aria-label={t.walletProximityTitle}
            className={`shrink-0 px-3 py-2 rounded-full text-[11px] font-extrabold ${
              proximityArmed
                ? 'bg-[#61CE70]/25 text-[#003F2F]'
                : 'bg-[#003F2F] text-[#DFAF71]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
          </BouncyButton>
        </div>

        <AnimatePresence>
          {showBackInfo && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="pt-2 border-t border-[#003F2F]/10 text-[11px] text-[#66706B] space-y-1.5 overflow-hidden"
            >
              <p>
                <strong className="text-[#003F2F]">{t.walletPointsLabel} :</strong> +
                {loyaltyConfig.pointsPerDt} pts / 1 {store.currency}
              </p>
              {member && (
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[10px] truncate">{member.email}</span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 text-[#6A1413] font-bold cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3 h-3" />
                    {t.authLogout}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Counter Sand-QR Lightbox Sheet */}
      <BouncyBottomSheet
        open={counterModalOpen}
        onClose={() => setCounterModalOpen(false)}
        zIndexClass="z-50"
        maxWidthClass="sm:max-w-sm"
        panelClassName="bg-white border border-[#003F2F]/10"
        bodyClassName="flex-1 overflow-y-auto no-scrollbar overscroll-contain touch-pan-y px-6 pb-8 text-center space-y-5 safe-pb"
      >
        <div className="space-y-1">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#BC7E34]">
            {store.name} · {currentStamps} / {stampsRequired}
          </span>
          <h3 className="font-serif-receipt text-[34px] leading-none text-[#121715]">
            {t.walletQrTitle}
          </h3>
        </div>

        <div className="mx-auto w-60 h-60 rounded-[28px] border border-[#003F2F]/20 bg-white p-4 shadow-xl flex items-center justify-center overflow-hidden">
          <SandQrCanvas value={qrPayload} size={208} animKey={`modal-${qrAnimSeed}`} />
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#121715] whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#BC7E34] animate-pulse shrink-0" />
            <span>
              {t.walletQrHint} · 0:{String(counterSeconds).padStart(2, '0')}
            </span>
          </div>
          <p className="text-[11px] text-[#66706B]">
            {member?.name} · {member?.cardNumber}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <BouncyButton
            onClick={() => setQrAnimSeed((k) => k + 1)}
            className="px-4 py-3.5 rounded-full glass-card border border-[#003F2F]/15 text-[#003F2F] text-xs font-bold flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.walletReplayQr}</span>
          </BouncyButton>
          <BouncyButton
            onClick={() => setCounterModalOpen(false)}
            className="flex-1 py-3.5 rounded-full bg-[#003F2F] text-white text-xs font-bold"
          >
            {t.closeLabel}
          </BouncyButton>
        </div>
      </BouncyBottomSheet>

      {/* Offers Sheet */}
      <BouncyBottomSheet
        open={showOffersModal}
        onClose={() => setShowOffersModal(false)}
        zIndexClass="z-50"
        maxWidthClass="sm:max-w-md"
        panelClassName="bg-[#FAF9F5] border border-[#003F2F]/12"
        bodyClassName="flex-1 overflow-y-auto no-scrollbar overscroll-contain touch-pan-y px-6 pb-6 space-y-2.5 safe-pb"
        header={
          <div className="flex items-center justify-between pt-1">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#BC7E34]">
                {store.name}
              </span>
              <h3 className="font-serif-receipt text-3xl text-[#003F2F]">
                {t.walletOffersTitle}
              </h3>
            </div>
            <BouncyButton
              onClick={() => setShowOffersModal(false)}
              className="w-9 h-9 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
              aria-label={t.closeLabel}
            >
              <motion.span
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.85, rotate: 90 }}
                transition={SPRING_BOUNCY}
                className="flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </motion.span>
            </BouncyButton>
          </div>
        }
      >
        {(loyaltyConfig.offers || []).map((offer) => (
          <div
            key={offer.id}
            className="glass-card rounded-[22px] p-4 flex items-start justify-between gap-3 border border-[#003F2F]/12"
          >
            <div className="space-y-1">
              <span className="inline-block px-2 py-0.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-[9px] font-extrabold tracking-wider">
                {offer.badge}
              </span>
              <h4 className="text-sm font-bold text-[#003F2F]">{offer.title}</h4>
              <p className="text-xs text-[#66706B]">{offer.subtitle}</p>
            </div>
            <Bell className="w-4 h-4 text-[#BC7E34] shrink-0 mt-1" />
          </div>
        ))}
      </BouncyBottomSheet>

      {/* Profile Edit Sheet */}
      <BouncyBottomSheet
        open={Boolean(showProfileEdit && member)}
        onClose={() => setShowProfileEdit(false)}
        zIndexClass="z-50"
        maxWidthClass="sm:max-w-md"
        panelClassName="bg-[#FAF9F5] border border-[#003F2F]/12"
        bodyClassName="flex-1 overflow-y-auto no-scrollbar overscroll-contain touch-pan-y px-6 pb-6 space-y-4 safe-pb"
        header={
          <div className="flex items-center justify-between pt-1">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#BC7E34]">
                {t.walletMemberBadge}
              </span>
              <h3 className="font-serif-receipt text-3xl text-[#003F2F]">
                {t.walletEditProfileBtn}
              </h3>
            </div>
            <BouncyButton
              onClick={() => setShowProfileEdit(false)}
              className="w-9 h-9 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
              aria-label={t.closeLabel}
            >
              <motion.span
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.85, rotate: 90 }}
                transition={SPRING_BOUNCY}
                className="flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </motion.span>
            </BouncyButton>
          </div>
        }
      >
        {member && (
          <form onSubmit={handleSaveProfile} className="space-y-3.5">
            <div className="space-y-1.5 min-w-0">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                {t.authEmail}
              </label>
              <input
                type="email"
                disabled
                value={member.email}
                className="w-full min-w-0 box-border rounded-2xl bg-[#003F2F]/5 px-4 py-3 text-sm text-[#66706B] border border-[#003F2F]/15"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                {t.authFullName}
              </label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full min-w-0 box-border rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                <Cake className="w-3.5 h-3.5 text-[#BC7E34]" />
                {t.authBirthDate}
              </label>
              <input
                type="date"
                value={formBirthday}
                onChange={(e) => setFormBirthday(e.target.value)}
                className="w-full min-w-0 box-border appearance-none rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                {t.authPhoneOptional}
              </label>
              <input
                type="tel"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="+216 ..."
                className="w-full min-w-0 box-border rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
              />
            </div>

            <BouncyButton
              type="submit"
              disabled={savingProfile}
              className="w-full py-3.5 rounded-full bg-[#003F2F] text-white font-bold text-sm shadow-xl shadow-[#003F2F]/25 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-[#DFAF71]" />
              {savingProfile ? '...' : t.confirmTable}
            </BouncyButton>

            <button
              type="button"
              onClick={() => {
                setShowProfileEdit(false);
                handleLogout();
              }}
              className="w-full py-2 text-xs font-bold text-[#6A1413] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.authLogout}
            </button>
          </form>
        )}
      </BouncyBottomSheet>

      {/* Interactive Phone Wallet Pass Sheet (Redesigned Luxury Textured Pass Preview + Swipeable) */}
      <BouncyBottomSheet
        open={Boolean(walletPassSheet && member)}
        onClose={() => setWalletPassSheet(null)}
        zIndexClass="z-[70]"
        maxWidthClass="sm:max-w-md"
        panelClassName="bg-[#FAF9F5] border border-[#003F2F]/12"
        bodyClassName="flex-1 overflow-y-auto no-scrollbar overscroll-contain touch-pan-y px-6 pb-6 space-y-4 safe-pb"
        header={
          walletPassSheet ? (
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[#003829] text-[#DFAF71] border border-[#DFAF71]/40 flex items-center justify-center shrink-0 shadow-sm">
                  {walletPassSheet.platform === 'apple' ? (
                    <AppleLogoSvg />
                  ) : (
                    <CreditCard className="w-4.5 h-4.5 text-[#61CE70]" />
                  )}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#BC7E34]">
                    {walletPassSheet.platform === 'apple' ? 'Apple Wallet' : 'Google Wallet'}
                  </span>
                  <h3 className="text-lg font-extrabold text-[#003F2F] leading-tight">
                    {loyaltyConfig.cardTitle}
                  </h3>
                </div>
              </div>
              <BouncyButton
                onClick={() => setWalletPassSheet(null)}
                className="w-9 h-9 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
                aria-label={t.closeLabel}
              >
                <X className="w-4 h-4" />
              </BouncyButton>
            </div>
          ) : null
        }
      >
        {walletPassSheet && member && (
          <>
            {/* Premium Textured Pass Card Preview matching in-app Stamp Card */}
            <div
              style={{
                background:
                  'linear-gradient(142deg, #003829 0%, #093024 45%, #3C2417 85%, #5C3723 100%)',
              }}
              className="wallet-glint wallet-texture-noise wallet-card-bezel relative rounded-[26px] text-[#FAF8F3] border border-[#DFAF71]/40 p-4 space-y-3.5 shadow-[0_18px_40px_rgba(0,40,30,0.34)] overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none wallet-texture-lattice opacity-75"
              />
              <div
                aria-hidden="true"
                className="absolute -right-10 -top-10 w-36 h-36 rounded-full border border-[#DFAF71]/20 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute -right-4 -top-4 w-24 h-24 rounded-full border border-dashed border-[#DFAF71]/18 pointer-events-none"
              />

              <div className="relative z-10 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#FAF8F3]/95 p-1 shadow-md border border-[#DFAF71]/50 flex items-center justify-center shrink-0">
                    <ShimmerImage
                      src={store.iconUrl || store.logoUrl || '/images/brand/clickairouan-icon.png'}
                      alt={store.name}
                      loading="eager"
                      wrapperClassName="w-full h-full rounded-full"
                      className="w-full h-full object-contain rounded-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="font-serif-receipt text-[20px] leading-none wallet-embossed-dark block truncate">
                      {store.name}
                    </span>
                    <span className="text-[9px] uppercase tracking-[0.16em] text-[#DFAF71] font-bold block mt-0.5 truncate">
                      {walletPassSheet.platform === 'apple' ? 'Apple Wallet Pass' : 'Google Wallet Pass'}
                    </span>
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <span className="block text-[8.5px] uppercase tracking-widest text-white/65 font-bold">
                    {t.walletPointsLabel}
                  </span>
                  <span className="text-lg font-extrabold leading-none">{currentPoints}</span>
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-5 gap-1.5">
                {Array.from({ length: Math.min(10, Math.max(5, stampsRequired)) }, (_, idx) => {
                  const totalSlots = Math.min(10, Math.max(5, stampsRequired));
                  const stamped = idx < currentStamps;
                  const isMilestone = idx === totalSlots - 1 || idx === 4;
                  const beanSrc = isMilestone
                    ? '/images/wallet/coffee-pill-gold.png'
                    : '/images/wallet/coffee-pill-dark.png';
                  return (
                    <div
                      key={idx}
                      className={`h-8 rounded-[10px] flex items-center justify-center ${
                        stamped
                          ? 'bg-gradient-to-br from-[#F4D08F]/92 via-[#DFAF71]/88 to-[#A96D24]/92 border border-[#FFF4DC]/70 shadow-sm'
                          : 'border border-dashed border-white/25 bg-white/[0.05]'
                      }`}
                    >
                      {stamped ? (
                        <ShimmerImage
                          src={beanSrc}
                          alt=""
                          aria-hidden="true"
                          loading="eager"
                          wrapperClassName="w-4.5 h-4.5 rounded-full"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-[8px] font-extrabold text-white/55">
                          {idx === totalSlots - 1 ? 'FREE' : idx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="relative z-10 rounded-[18px] bg-white p-2.5 flex items-center gap-3 shadow-md">
                <div className="w-12 h-12 shrink-0 rounded-md overflow-hidden">
                  <SandQrCanvas value={qrPayload} size={48} animKey={`pass-${qrAnimSeed}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-extrabold text-[#121715] truncate">
                    {member.name}
                  </span>
                  <span dir="ltr" className="block font-mono-receipt text-[11px] font-bold text-[#BC7E34]">
                    {walletPassSheet.cardNumber}
                  </span>
                </div>
                <span className="px-2 py-1 rounded-full bg-[#003F2F]/8 text-[10px] font-extrabold text-[#003F2F] shrink-0">
                  {currentStamps}/{stampsRequired}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#66706B] leading-relaxed bg-[#003F2F]/[0.05] border border-[#003F2F]/10 rounded-2xl p-3">
              {walletPassSheet.hint}
            </p>

            <div className="space-y-2.5">
              {deferredInstallPrompt ? (
                <BouncyButton
                  onClick={async () => {
                    await deferredInstallPrompt.prompt();
                    setDeferredInstallPrompt(null);
                    setWalletPassSheet(null);
                  }}
                  className="w-full py-3.5 px-5 rounded-full bg-[#003F2F] text-[#DFAF71] font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Ajouter la Carte sur l’Écran d’Accueil</span>
                </BouncyButton>
              ) : (
                <div className="rounded-2xl bg-white border border-[#003F2F]/15 p-3.5 space-y-1.5 text-xs text-[#003F2F]">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-[#BC7E34]" />
                    <span>Accès direct 1-clic sur iPhone & Android :</span>
                  </div>
                  <p className="text-[11px] text-[#66706B] leading-relaxed">
                    Dans le menu du navigateur (<strong className="text-[#003F2F]">Partager</strong>), touchez{' '}
                    <strong className="text-[#003F2F]">Sur l’écran d’accueil</strong> pour fixer votre carte QR + recevoir les alertes même navigateur fermé.
                  </p>
                </div>
              )}

              <BouncyButton
                onClick={() => {
                  setWalletPassSheet(null);
                  setCounterModalOpen(true);
                }}
                className="w-full py-3 rounded-full glass-card border border-[#003F2F]/15 text-[#003F2F] font-bold text-xs flex items-center justify-center gap-2"
              >
                <QrCode className="w-4 h-4 text-[#BC7E34]" />
                <span>{t.walletQrTitle}</span>
              </BouncyButton>
            </div>
          </>
        )}
      </BouncyBottomSheet>
    </motion.div>
  );
};
