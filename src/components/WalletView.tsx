import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Bell,
  BellRing,
  Cake,
  Check,
  ChevronRight,
  Coffee,
  Download,
  ExternalLink,
  Flame,
  Gift,
  Heart,
  Info,
  LogOut,
  Plus,
  QrCode,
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
import { BouncyButton, SPRING_BOUNCY, SPRING_SMOOTH } from './Bouncy';
import { useT } from '../i18n';
import {
  fetchLoyaltyMember,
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
  birthdayStatus: LoyaltyBirthdayStatus | null;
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

/**
 * Animated QR Generator: QR squares fall smoothly from vertical blur into their exact crisp grid positions.
 */
const AnimatedQrCode: React.FC<{ value: string; size?: number; animKey?: string | number }> = ({
  value,
  size = 180,
  animKey = 1,
}) => {
  const { gridSize, rowBuckets } = useMemo(() => {
    const qr = QRCode.create(value || 'CLICKAIROUAN', { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    const buckets: Array<{ r: number; cells: { x: number; y: number }[] }> = [];
    for (let r = 0; r < n; r++) {
      const cells: { x: number; y: number }[] = [];
      for (let c = 0; c < n; c++) {
        if (qr.modules.data[r * n + c]) {
          cells.push({ x: c, y: r });
        }
      }
      if (cells.length > 0) buckets.push({ r, cells });
    }
    return { gridSize: n, rowBuckets: buckets };
  }, [value]);

  const pad = 1;
  const vbSize = gridSize + pad * 2;

  return (
    <svg
      key={String(animKey) + value}
      viewBox={`0 0 ${vbSize} ${vbSize}`}
      width={size}
      height={size}
      className="block w-full h-full select-none"
      shapeRendering="crispEdges"
      role="img"
      aria-label="QR Code Fidélité"
    >
      <rect width={vbSize} height={vbSize} fill="#FFFFFF" rx="1.5" />
      {rowBuckets.map((bucket) => (
        <motion.g
          key={bucket.r}
          initial={{
            opacity: 0,
            y: -Math.max(4, (gridSize - bucket.r) * 0.45),
            filter: 'blur(2.5px)',
          }}
          animate={{
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
          }}
          transition={{
            duration: 0.48,
            delay: (bucket.r / Math.max(1, gridSize)) * 0.42,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {bucket.cells.map((cell) => (
            <rect
              key={`${cell.x}_${cell.y}`}
              x={cell.x + pad}
              y={cell.y + pad}
              width={1.03}
              height={1.03}
              fill="#0F1714"
            />
          ))}
        </motion.g>
      ))}
    </svg>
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
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterSeconds, setCounterSeconds] = useState(30);
  const [qrAnimSeed, setQrAnimSeed] = useState(1);
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [showBackInfo, setShowBackInfo] = useState(false);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [walletStatusMsg, setWalletStatusMsg] = useState<string | null>(null);
  const [downloadingPass, setDownloadingPass] = useState<'apple' | 'google' | 'share' | null>(null);

  // Profile Edit State
  const [formName, setFormName] = useState(member?.name || '');
  const [formBirthday, setFormBirthday] = useState(member?.birthday || '');
  const [formPhone, setFormPhone] = useState(member?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const qrPayload = member
    ? `CLICKAIROUAN:${member.id}:${member.cardNumber}`
    : `CLICKAIROUAN:GUEST:PREVIEW`;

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

  const unreadCount = notifications.filter((n) => !n.read).length;

  const generatePassPngBlob = async (): Promise<{ dataUrl: string; blob: Blob }> => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 1440;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 960, 1440);
    grad.addColorStop(0, '#003F2F');
    grad.addColorStop(0.55, '#0F2A22');
    grad.addColorStop(1, '#3B2317');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 1440);

    const rad = ctx.createRadialGradient(780, 180, 20, 780, 180, 480);
    rad.addColorStop(0, 'rgba(223, 175, 113, 0.28)');
    rad.addColorStop(1, 'transparent');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 960, 1440);

    ctx.fillStyle = '#DFAF71';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('CLICK’AIROUAN CLUB · WALLET PASS', 68, 108);

    ctx.fillStyle = '#FAF8F3';
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText(loyaltyConfig.cardTitle, 68, 182);

    ctx.fillStyle = '#DFAF71';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${currentPoints} PTS`, 892, 182);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`TAMPONS : ${currentStamps} / ${stampsRequired}`, 68, 285);

    for (let i = 0; i < stampsRequired; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const cx = 148 + col * 165;
      const cy = 380 + row * 155;
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      if (i < currentStamps) {
        ctx.fillStyle = '#DFAF71';
        ctx.fill();
        ctx.fillStyle = '#003F2F';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OK', cx, cy + 9);
      } else {
        ctx.strokeStyle = 'rgba(223, 175, 113, 0.4)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(i === stampsRequired - 1 ? 'FREE' : String(i + 1), cx, cy + 7);
      }
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(64, 760, 832, 540, 42);
    ctx.fill();

    const qrImgUrl = await QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 420,
      color: { dark: '#003F2F', light: '#FFFFFF' },
    });
    const qrImg = new Image();
    qrImg.src = qrImgUrl;
    await new Promise((res) => {
      qrImg.onload = res;
    });
    ctx.drawImage(qrImg, 108, 825, 390, 390);

    ctx.fillStyle = '#66706B';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('MEMBRE', 536, 900);
    ctx.fillStyle = '#003F2F';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText(member?.name || 'Membre Click’airouan', 536, 956);

    ctx.fillStyle = '#66706B';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('CARTE N°', 536, 1045);
    ctx.fillStyle = '#121715';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(member?.cardNumber || '0000 0000 0000', 536, 1098);

    ctx.fillStyle = '#BC7E34';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Scanner au comptoir Click’airouan', 536, 1185);

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '22px sans-serif';
    ctx.fillText(`${store.address} · ${loyaltyConfig.rewardTitle}`, 68, 1375);

    const dataUrl = canvas.toDataURL('image/png');
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/png')
    );
    return { dataUrl, blob };
  };

  const triggerPngDownload = (dataUrl: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `clickairouan-wallet-${(member?.cardNumber || 'pass').replace(/\s+/g, '')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleWalletExport = async (platform: 'apple' | 'google') => {
    if (!member) {
      onOpenAuth();
      return;
    }
    setDownloadingPass(platform);
    try {
      const res = await requestNativeWalletPass(platform, member.id);
      if (platform === 'google' && res.configured && res.saveUrl) {
        window.open(res.saveUrl, '_blank', 'noopener,noreferrer');
        setWalletStatusMsg(res.hint);
        return;
      }
      setWalletStatusMsg(res.hint);
      const { dataUrl } = await generatePassPngBlob();
      triggerPngDownload(dataUrl);
    } finally {
      setDownloadingPass(null);
      setTimeout(() => setWalletStatusMsg(null), 5000);
    }
  };

  const handleRealShare = async () => {
    if (!member) {
      onOpenAuth();
      return;
    }
    setDownloadingPass('share');
    try {
      const { dataUrl, blob } = await generatePassPngBlob();
      const file = new File([blob], `clickairouan-carte-${member.name.replace(/\s+/g, '-')}.png`, {
        type: 'image/png',
      });
      const shareText = `Ma carte Click’airouan Club (${member.points} pts · ${currentStamps}/${stampsRequired} tampons) — ${window.location.origin}`;

      if (navigator.share) {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${loyaltyConfig.cardTitle} — ${member.name}`,
            text: shareText,
            files: [file],
          });
          setWalletStatusMsg('Carte partagée avec succès.');
          return;
        }
        await navigator.share({
          title: `${loyaltyConfig.cardTitle} — ${member.name}`,
          text: shareText,
          url: window.location.origin,
        });
        setWalletStatusMsg('Lien de votre carte partagé.');
        return;
      }

      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
      }
      triggerPngDownload(dataUrl);
      setWalletStatusMsg('Carte téléchargée et lien copié dans le presse-papiers.');
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        const { dataUrl } = await generatePassPngBlob();
        triggerPngDownload(dataUrl);
        setWalletStatusMsg('Carte prête et enregistrée sur votre appareil.');
      }
    } finally {
      setDownloadingPass(null);
      setTimeout(() => setWalletStatusMsg(null), 4000);
    }
  };

  const handleToggleBrowserNotifications = async () => {
    if (!member) {
      onOpenAuth();
      return;
    }
    const nextEnabled = !member.notificationsEnabled;
    if (nextEnabled) {
      const pushRes = await subscribeWebPush(member.id);
      if (pushRes.permission === 'granted' && typeof Notification !== 'undefined') {
        new Notification('Click’airouan Club', {
          body: birthdayStatus?.isBirthdayNear
            ? loyaltyConfig.birthdayGiftTitle
            : `Alertes fidélité et cadeaux activées pour ${member.name}.`,
          icon: store.iconUrl || '/images/brand/clickairouan-icon.png',
        });
      }
      setWalletStatusMsg(
        pushRes.permission === 'denied'
          ? 'Autorisez les notifications dans les réglages du navigateur.'
          : 'Alertes activées pour votre carte.'
      );
    } else {
      setWalletStatusMsg('Alertes mises en pause.');
    }
    const updated = await updateLoyaltyMember(member.id, {
      notificationsEnabled: nextEnabled,
      markNotificationsRead: true,
    });
    if (updated) onSessionUpdate(updated);
    setTimeout(() => setWalletStatusMsg(null), 4000);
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
        setWalletStatusMsg('Profil mis à jour.');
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

  // True iOS Apple Wallet ordering: active card lifts to top (z-30, sharp), inactive cards sink behind with smooth blur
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
          <BouncyButton
            onClick={onBack}
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
            aria-label="Retour"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </BouncyButton>
          <h1 className="font-serif-receipt text-[38px] leading-none text-[#121715] tracking-tight">
            Wallet
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <BouncyButton
            onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#121715] shadow-sm"
            aria-label="QR Comptoir"
          >
            <ScanLine className="w-4.5 h-4.5" />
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
            className="w-10 h-10 rounded-full bg-[#121715] text-white flex items-center justify-center shadow-lg"
            aria-label="Profil / Compte"
          >
            <Plus className="w-5 h-5" />
          </BouncyButton>
        </div>
      </div>

      {/* Sub-header summary + offers + saved favorites link */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-[#66706B]">
          3 cartes · <strong className="text-[#121715]">{currentPoints.toLocaleString()}</strong> pts
        </span>
        <div className="flex items-center gap-1.5">
          {member && onOpenBrowseFavorites && (
            <BouncyButton
              onClick={onOpenBrowseFavorites}
              className="px-2.5 py-1 rounded-full glass-card border border-[#6A1413]/15 text-[11px] font-bold text-[#6A1413] flex items-center gap-1"
            >
              <Heart className="w-3 h-3 fill-[#6A1413]" />
              <span>{member.favorites?.length || 0}</span>
            </BouncyButton>
          )}
          <BouncyButton
            onClick={() => setShowOffersModal(true)}
            className="px-3 py-1 rounded-full glass-card border border-[#003F2F]/10 text-[11px] font-bold text-[#121715] flex items-center gap-1.5"
          >
            <Tag className="w-3 h-3 text-[#BC7E34]" />
            <span>{loyaltyConfig.offers?.length || 3} offres</span>
            <ChevronRight className="w-3 h-3 text-[#66706B]" />
          </BouncyButton>
        </div>
      </div>

      {/* Status Toast / Birthday Smart Banner (No emojis) */}
      <AnimatePresence>
        {(walletStatusMsg || birthdayStatus?.isBirthdayNear) && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_BOUNCY}
            className="rounded-[22px] bg-gradient-to-r from-[#6A1413] via-[#8F1E1C] to-[#BC7E34] text-white p-3.5 shadow-lg flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Cake className="w-5 h-5 text-[#DFAF71]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-extrabold leading-tight">
                {walletStatusMsg ||
                  (birthdayStatus?.isBirthdayToday
                    ? `Joyeux Anniversaire ${member?.name}`
                    : `Anniversaire dans ${birthdayStatus?.daysUntil} jour(s)`)}
              </div>
              <p className="text-[11px] text-white/85 truncate mt-0.5">
                {walletStatusMsg ? loyaltyConfig.rewardTitle : loyaltyConfig.birthdayGiftTitle}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Guest Account Required Banner (Leads to Dedicated Login / Signup View) */}
      {!member && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-[26px] p-4 border border-[#DFAF71]/45 space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-bold text-[#003F2F]">{t.accountRequiredTitle}</h2>
              <p className="text-[11px] text-[#66706B] leading-relaxed mt-0.5">
                {t.accountRequiredDesc}
              </p>
            </div>
          </div>
          <BouncyButton
            onClick={onOpenAuth}
            className="w-full py-3 px-4 rounded-full bg-[#003F2F] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#DFAF71]" />
            {t.loginTitle} / {t.signupTitle}
          </BouncyButton>
        </motion.div>
      )}

      {/* ============ AUTHENTIC iOS APPLE WALLET STACK WITH FOCUS BLUR ============ */}
      <div className="relative pt-1">
        {orderedCards.map((cardKey, deckIdx) => {
          const isFocused = cardKey === activeCard;
          const depth = orderedCards.length - 1 - deckIdx; // 0 = top active, 1 = middle blur, 2 = back blur
          const overlapOffset = depth > 0 ? -depth * 18 : 0;

          if (cardKey === 'birthday') {
            return (
              <motion.div
                key="card-birthday"
                layout
                onClick={() => setActiveCard('birthday')}
                animate={{
                  scale: isFocused ? 1 : 1 - depth * 0.035,
                  y: isFocused ? 0 : overlapOffset,
                  filter: isFocused ? 'blur(0px)' : `blur(${depth * 2.5}px)`,
                  opacity: isFocused ? 1 : 0.72,
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                style={{
                  zIndex: isFocused ? 30 : 10 + deckIdx,
                  background: 'linear-gradient(135deg, #6A1413 0%, #8C1D1B 58%, #BC7E34 100%)',
                }}
                className={`wallet-glint rounded-[26px] text-white cursor-pointer select-none shadow-[0_18px_40px_rgba(106,20,19,0.28)] border border-white/20 overflow-hidden ${
                  isFocused ? 'p-5 relative mt-2' : 'px-4 pt-3 pb-7 -mb-7 relative'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                      <Gift className="w-4.5 h-4.5 text-[#DFAF71]" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-serif-receipt text-[22px] leading-none wallet-embossed-dark truncate">
                        Anniversaire & VIP
                      </h3>
                      <p className="text-[9px] uppercase tracking-[0.16em] text-white/75 font-bold mt-0.5 truncate">
                        ALERTES INTELLIGENTES · CLICK’AIROUAN
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[9px] uppercase tracking-widest text-white/70 font-bold">
                      ALERTES
                    </span>
                    <span className="text-base font-extrabold leading-none">
                      {unreadCount > 0 ? `${unreadCount} NEW` : 'VIP'}
                    </span>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isFocused && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className="pt-4 space-y-3 overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="rounded-2xl bg-black/20 border border-white/15 p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#DFAF71]">
                          <span className="flex items-center gap-1.5">
                            <Cake className="w-3.5 h-3.5" />
                            Cadeau d’anniversaire
                          </span>
                          <span>
                            {member?.birthday
                              ? birthdayStatus?.isBirthdayToday
                                ? 'AUJOURD’HUI'
                                : birthdayStatus?.daysUntil !== null &&
                                  birthdayStatus?.daysUntil !== undefined
                                ? `J-${birthdayStatus.daysUntil}`
                                : member.birthday
                              : 'Non défini'}
                          </span>
                        </div>
                        <p className="text-xs text-white/90 font-medium">
                          {loyaltyConfig.birthdayGiftTitle}
                        </p>
                      </div>

                      <BouncyButton
                        onClick={handleToggleBrowserNotifications}
                        className="w-full py-2.5 px-3.5 rounded-full bg-white text-[#6A1413] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        {member?.notificationsEnabled
                          ? 'Notifications activées'
                          : 'Activer les notifications'}
                      </BouncyButton>

                      {notifications.length > 0 && (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar pt-1">
                          {notifications.slice(0, 4).map((n) => (
                            <div
                              key={n.id}
                              className="rounded-xl bg-white/12 px-3 py-2 text-[11px] border border-white/10"
                            >
                              <div className="font-bold text-[#DFAF71] flex items-center justify-between">
                                <span>{n.title}</span>
                                {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#61CE70]" />}
                              </div>
                              <p className="text-white/85 mt-0.5 leading-snug">{n.message}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          }

          if (cardKey === 'streak') {
            return (
              <motion.div
                key="card-streak"
                layout
                onClick={() => setActiveCard('streak')}
                animate={{
                  scale: isFocused ? 1 : 1 - depth * 0.035,
                  y: isFocused ? 0 : overlapOffset,
                  filter: isFocused ? 'blur(0px)' : `blur(${depth * 2.5}px)`,
                  opacity: isFocused ? 1 : 0.72,
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                style={{
                  zIndex: isFocused ? 30 : 10 + deckIdx,
                  background: 'linear-gradient(145deg, #F5BE42 0%, #DFAF71 48%, #BC7E34 100%)',
                }}
                className={`wallet-glint rounded-[26px] text-[#1A1612] cursor-pointer select-none shadow-[0_18px_40px_rgba(188,126,52,0.3)] border border-white/35 overflow-hidden ${
                  isFocused ? 'p-5 relative mt-2' : 'px-4 pt-3 pb-7 -mb-7 relative'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#1A1612]/12 border border-[#1A1612]/15 flex items-center justify-center shrink-0">
                      <Flame className="w-4.5 h-4.5 text-[#1A1612]" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-serif-receipt text-[22px] leading-none wallet-embossed-light truncate">
                        Click’airouan Streak
                      </h3>
                      <p className="text-[9px] uppercase tracking-[0.16em] text-[#1A1612]/70 font-bold mt-0.5 truncate">
                        CHECK-INS & VISITES FRÉQUENTES
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[9px] uppercase tracking-widest text-[#1A1612]/65 font-bold">
                      VISITES
                    </span>
                    <span className="text-xl font-extrabold leading-none">
                      {member?.totalVisits ?? 0}
                    </span>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isFocused && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className="pt-4 space-y-4 overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div>
                        <span className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#1A1612]/65">
                          CHECK-INS
                        </span>
                        <h4 className="font-serif-receipt text-[36px] leading-none text-[#1A1612] wallet-embossed-light">
                          Week streak
                        </h4>
                      </div>

                      <div className="flex items-center justify-between gap-1.5">
                        {WEEK_DAYS.map((day, idx) => {
                          const checked = weekCheckIns[idx];
                          return (
                            <div key={idx} className="flex flex-col items-center gap-1.5">
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                                  checked
                                    ? 'bg-[#1D1B18] border-[#1D1B18] text-[#F5BE42] shadow-md'
                                    : 'border-[#1D1B18]/25 text-transparent bg-transparent'
                                }`}
                              >
                                <Check className="w-4.5 h-4.5 stroke-[2.8]" />
                              </div>
                              <span className="text-[10px] font-bold text-[#1A1612]/70">{day}</span>
                            </div>
                          );
                        })}
                      </div>

                      <p className="text-xs font-semibold text-[#1A1612]/80">
                        {currentStreak} visite(s) cette semaine · continuez votre série VIP
                      </p>

                      {/* Crisp QR Strip with Falling Blurred Squares Animation */}
                      <div
                        onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
                        className="rounded-[20px] bg-white p-3.5 flex items-center gap-3.5 shadow-md cursor-pointer"
                      >
                        <div className="w-20 h-20 shrink-0 rounded-lg overflow-hidden">
                          <AnimatedQrCode value={qrPayload} size={80} animKey={`streak-${qrAnimSeed}`} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div>
                            <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                              MEMBRE
                            </span>
                            <span className="block text-sm font-extrabold text-[#121715] truncate">
                              {member?.name || 'Connexion requise'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                              CARTE N°
                            </span>
                            <span className="font-mono-receipt text-xs font-bold text-[#121715]">
                              {member?.cardNumber || '0000 0000 0000'}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#BC7E34]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F5BE42]" />
                            Scanner au comptoir
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          }

          // Main Card: Click’airouan Club Stamp Card
          return (
            <motion.div
              key="card-stamp"
              layout
              onClick={() => setActiveCard('stamp')}
              animate={{
                scale: isFocused ? 1 : 1 - depth * 0.035,
                y: isFocused ? 0 : overlapOffset,
                filter: isFocused ? 'blur(0px)' : `blur(${depth * 2.5}px)`,
                opacity: isFocused ? 1 : 0.72,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              style={{
                zIndex: isFocused ? 30 : 10 + deckIdx,
                background:
                  'linear-gradient(140deg, #003F2F 0%, #1C2D24 45%, #4A2D1E 82%, #633D29 100%)',
              }}
              className={`wallet-glint rounded-[28px] text-[#FAF8F3] cursor-pointer select-none shadow-[0_22px_46px_rgba(0,40,30,0.34)] border border-white/20 overflow-hidden ${
                isFocused ? 'p-5 relative mt-2' : 'px-4 pt-3 pb-7 -mb-7 relative'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#DFAF71]/25 border border-[#DFAF71]/40 flex items-center justify-center shrink-0">
                    <Coffee className="w-4.5 h-4.5 text-[#DFAF71]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-serif-receipt text-[24px] leading-none wallet-embossed-dark truncate">
                      {loyaltyConfig.cardTitle}
                    </h3>
                    <p className="text-[9px] uppercase tracking-[0.16em] text-white/70 font-bold mt-0.5 truncate">
                      {loyaltyConfig.cardSubtitle}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="block text-[9px] uppercase tracking-widest text-white/65 font-bold">
                    POINTS
                  </span>
                  <motion.span
                    key={currentPoints}
                    initial={{ scale: 1.25 }}
                    animate={{ scale: 1 }}
                    transition={SPRING_BOUNCY}
                    className="text-2xl font-extrabold leading-none text-[#FAF8F3]"
                  >
                    {currentPoints}
                  </motion.span>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {isFocused && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="pt-4 space-y-4 overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-[#DFAF71]/90">
                      <span>CARTE A TAMPONS</span>
                      <span className="font-mono-receipt text-xs text-white/90">
                        {currentStamps} / {stampsRequired}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2.5">
                      {Array.from({ length: stampsRequired }, (_, idx) => {
                        const isStamped = idx < currentStamps;
                        const isNewest = justAwardedStamp && idx === currentStamps - 1;
                        const isLastFree = idx === stampsRequired - 1;

                        return (
                          <motion.div
                            key={idx}
                            initial={isNewest ? { scale: 2, rotate: -22, opacity: 0 } : false}
                            animate={
                              isStamped
                                ? {
                                    scale: isNewest ? [1.2, 0.94, 1] : 1,
                                    rotate: 0,
                                    opacity: 1,
                                  }
                                : { scale: 1, opacity: 1 }
                            }
                            transition={SPRING_BOUNCY}
                            className={`aspect-square rounded-full flex items-center justify-center relative ${
                              isStamped
                                ? 'bg-gradient-to-br from-[#F3C987] via-[#DFAF71] to-[#BC7E34] text-[#3B2114] shadow-[0_6px_16px_rgba(223,175,113,0.45)] border-2 border-[#FFF1D6]/75'
                                : 'border border-dashed border-white/30 bg-white/[0.04] text-white/55'
                            }`}
                          >
                            {isStamped ? (
                              <div className="w-7 h-7 rounded-full border border-[#3B2114]/25 flex items-center justify-center">
                                <Coffee className="w-4 h-4 stroke-[2.2]" />
                              </div>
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
                      {member?.freeRewardsAvailable && member.freeRewardsAvailable > 0 ? (
                        <strong className="text-[#61CE70]">
                          {member.freeRewardsAvailable} récompense(s) gratuite(s) disponible(s)
                        </strong>
                      ) : (
                        <>
                          Plus que{' '}
                          <strong className="text-[#DFAF71]">
                            {Math.max(1, stampsRequired - currentStamps)}
                          </strong>{' '}
                          pour : {loyaltyConfig.rewardTitle}
                        </>
                      )}
                    </div>

                    {/* White QR Strip with Animated Blurred Squares */}
                    <BouncyButton
                      onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
                      className="w-full rounded-[20px] bg-white p-3.5 flex items-center gap-3.5 shadow-xl text-left"
                    >
                      <div className="w-20 h-20 shrink-0 rounded-lg overflow-hidden">
                        <AnimatedQrCode value={qrPayload} size={80} animKey={`main-${qrAnimSeed}`} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div>
                          <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                            MEMBRE
                          </span>
                          <span className="block text-sm font-extrabold text-[#121715] truncate">
                            {member ? member.name : 'Connectez votre compte'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                            CARTE N°
                          </span>
                          <span className="font-mono-receipt text-xs font-bold text-[#121715]">
                            {member?.cardNumber || '0000 0000 0000'}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#BC7E34]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#BC7E34]" />
                          {member ? 'Scanner au comptoir' : 'Se connecter'}
                        </span>
                      </div>
                    </BouncyButton>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* Action Strip below Active Card (with real working Share!) */}
      <div className="flex items-center gap-2.5 pt-2">
        <BouncyButton
          onClick={() => (member ? setCounterModalOpen(true) : onOpenAuth())}
          className="flex-1 py-3.5 px-5 rounded-full bg-[#4A2D1E] text-white font-bold text-xs shadow-lg shadow-[#4A2D1E]/25 flex items-center justify-center gap-2"
        >
          <QrCode className="w-4 h-4 text-[#DFAF71]" />
          {member ? 'Présenter au comptoir' : 'Activer ma carte'}
        </BouncyButton>

        <BouncyButton
          onClick={() => setShowBackInfo((b) => !b)}
          className={`w-11 h-11 rounded-full glass-card flex items-center justify-center text-[#003F2F] border ${
            showBackInfo ? 'border-[#003F2F] bg-white' : 'border-[#003F2F]/15'
          }`}
          aria-label="Informations carte"
        >
          <Info className="w-4.5 h-4.5" />
        </BouncyButton>

        <BouncyButton
          onClick={handleRealShare}
          disabled={downloadingPass === 'share'}
          className="w-11 h-11 rounded-full glass-card flex items-center justify-center text-[#003F2F] border border-[#003F2F]/15"
          aria-label="Partager ma carte"
        >
          <Share2 className="w-4.5 h-4.5" />
        </BouncyButton>
      </div>

      {/* Apple Wallet & Google Wallet Pass Controls */}
      <div className="glass-card rounded-[26px] p-4 space-y-2.5 border border-[#003F2F]/12">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#66706B] flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[#003F2F]" />
            Ajouter à votre téléphone
          </span>
          <span className="text-[10px] font-semibold text-[#61CE70] flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            Prêt
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <BouncyButton
            onClick={() => handleWalletExport('apple')}
            disabled={downloadingPass !== null}
            className="py-3 px-3 rounded-2xl bg-[#0D0F0E] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md"
          >
            <AppleLogoSvg />
            <span>{downloadingPass === 'apple' ? '...' : 'Apple Wallet'}</span>
          </BouncyButton>

          <BouncyButton
            onClick={() => handleWalletExport('google')}
            disabled={downloadingPass !== null}
            className="py-3 px-3 rounded-2xl bg-[#1F2429] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md border border-white/10"
          >
            <Download className="w-3.5 h-3.5 text-[#61CE70]" />
            <span>{downloadingPass === 'google' ? '...' : 'Google Wallet'}</span>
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
                <strong className="text-[#003F2F]">Règle points :</strong> +
                {loyaltyConfig.pointsPerDt} points par 1 {store.currency} dépensé et +1 tampon dès{' '}
                {loyaltyConfig.minOrderForStamp ?? 3} {store.currency} par commande.
              </p>
              <p>
                <strong className="text-[#003F2F]">Anniversaire :</strong>{' '}
                {loyaltyConfig.birthdayGiftTitle} (valable J-{loyaltyConfig.birthdayWindowDays}).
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
                    {t.signOut}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Show At The Counter Sheet with Animated QR Squares */}
      <AnimatePresence>
        {counterModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCounterModalOpen(false)}
            className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: '100%', scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: '100%', scale: 0.96 }}
              transition={SPRING_SMOOTH}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-sm rounded-t-[36px] sm:rounded-[36px] bg-white shadow-2xl p-6 pb-8 text-center space-y-5 safe-pb"
            >
              <div className="w-10 h-1 rounded-full bg-[#121715]/15 mx-auto" />

              <div className="space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#BC7E34]">
                  CLICK’AIROUAN · TAMPON {currentStamps} SUR {stampsRequired}
                </span>
                <h3 className="font-serif-receipt text-[36px] leading-none text-[#121715]">
                  Show at the counter
                </h3>
              </div>

              <div className="mx-auto w-60 h-60 rounded-[28px] border border-[#003F2F]/20 bg-white p-4 shadow-xl flex items-center justify-center overflow-hidden">
                <AnimatedQrCode value={qrPayload} size={208} animKey={`modal-${qrAnimSeed}`} />
              </div>

              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#121715]">
                  <span className="w-2 h-2 rounded-full bg-[#BC7E34] animate-pulse" />
                  <span>Approchez du lecteur · 0:{String(counterSeconds).padStart(2, '0')}</span>
                </div>
                <p className="text-[11px] text-[#66706B]">
                  {member?.name} · Carte {member?.cardNumber}
                </p>
              </div>

              <BouncyButton
                onClick={() => setCounterModalOpen(false)}
                className="w-full py-3.5 rounded-full bg-[#003F2F] text-white text-xs font-bold"
              >
                Fermer
              </BouncyButton>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Offers Modal */}
      <AnimatePresence>
        {showOffersModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowOffersModal(false)}
            className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={SPRING_SMOOTH}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-[34px] sm:rounded-[34px] bg-[#FAF9F5] border border-[#003F2F]/12 p-6 space-y-4 safe-pb shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#BC7E34]">
                    Click’airouan Club
                  </span>
                  <h3 className="font-serif-receipt text-3xl text-[#003F2F]">
                    Avantages & Offres
                  </h3>
                </div>
                <BouncyButton
                  onClick={() => setShowOffersModal(false)}
                  className="w-9 h-9 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </BouncyButton>
              </div>

              <div className="space-y-2.5">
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
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean Non-Overlapping Profile Edit Modal (Zero emojis, fixed field alignment) */}
      <AnimatePresence>
        {showProfileEdit && member && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowProfileEdit(false)}
            className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={SPRING_SMOOTH}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-[34px] sm:rounded-[34px] bg-[#FAF9F5] border border-[#003F2F]/12 p-6 space-y-4 safe-pb max-h-[90dvh] overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#BC7E34]">
                    Compte Fidélité
                  </span>
                  <h3 className="font-serif-receipt text-3xl text-[#003F2F]">Mon Profil Club</h3>
                </div>
                <BouncyButton
                  onClick={() => setShowProfileEdit(false)}
                  className="w-9 h-9 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </BouncyButton>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-3.5">
                <div className="space-y-1.5 min-w-0">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                    Adresse E-mail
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
                    Nom complet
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
                    Date de naissance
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
                    Téléphone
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
                  {savingProfile ? 'Enregistrement...' : 'Mettre à jour mon profil'}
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
                  {t.signOut}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
