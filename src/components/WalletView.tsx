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
  Flame,
  Gift,
  Info,
  LogOut,
  Mail,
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
  LoyaltyConfig,
  LoyaltyMember,
  LoyaltyNotification,
  StoreConfig,
} from '../types';
import { BouncyButton, SPRING_BOUNCY, SPRING_SMOOTH } from './Bouncy';
import {
  authenticateLoyaltyMember,
  fetchLoyaltyMember,
  requestNativeWalletPass,
  saveLocalLoyaltyMember,
  updateLoyaltyMember,
  type LoyaltyBirthdayStatus,
} from '../services/menuApi';

interface WalletViewProps {
  store: StoreConfig;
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
  onBack: () => void;
}

const WEEK_DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export const WalletView: React.FC<WalletViewProps> = ({
  store,
  loyaltyConfig,
  member,
  notifications,
  birthdayStatus,
  justAwardedStamp = false,
  onSessionUpdate,
  onBack,
}) => {
  const [activeCard, setActiveCard] = useState<'stamp' | 'streak' | 'birthday'>('stamp');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterSeconds, setCounterSeconds] = useState(30);
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [showBackInfo, setShowBackInfo] = useState(false);
  const [showAuthSheet, setShowAuthSheet] = useState(false);
  const [walletStatusMsg, setWalletStatusMsg] = useState<string | null>(null);
  const [downloadingPass, setDownloadingPass] = useState<'apple' | 'google' | 'png' | null>(null);

  // Auth / profile form states
  const [formName, setFormName] = useState(member?.name || '');
  const [formEmail, setFormEmail] = useState(member?.email || '');
  const [formBirthday, setFormBirthday] = useState(member?.birthday || '');
  const [formPhone, setFormPhone] = useState(member?.phone || '');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  // Generate QR code for current member or preview guest pass
  const qrPayload = member
    ? `CLICKAIROUAN:${member.id}:${member.cardNumber}`
    : `CLICKAIROUAN:DEMO:4821-0937-5512`;

  useEffect(() => {
    QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 360,
      color: { dark: '#111614', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [qrPayload]);

  // Counter scan countdown timer
  useEffect(() => {
    if (!counterModalOpen) {
      setCounterSeconds(30);
      return;
    }
    const timer = setInterval(() => {
      setCounterSeconds((s) => (s <= 1 ? 30 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [counterModalOpen]);

  // Refresh member state when opening wallet
  useEffect(() => {
    if (!member?.id) return;
    fetchLoyaltyMember(member.id).then((res) => {
      if (res) {
        onSessionUpdate(res);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member?.id]);

  // Optional Google Identity Services initialization if VITE_GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (!googleClientId) return;
    const w = window as unknown as {
      google?: {
        accounts?: {
          id?: {
            initialize: (cfg: {
              client_id: string;
              callback: (resp: { credential?: string }) => void;
            }) => void;
            renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void;
          };
        };
      };
    };
    const mountGoogle = () => {
      if (w.google?.accounts?.id) {
        w.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (resp) => {
            if (!resp.credential) return;
            setAuthLoading(true);
            try {
              const session = await authenticateLoyaltyMember({
                googleCredential: resp.credential,
                provider: 'google',
                birthday: formBirthday || undefined,
              });
              onSessionUpdate(session);
              setShowAuthSheet(false);
            } catch {
              setAuthError('Connexion Google interrompue.');
            } finally {
              setAuthLoading(false);
            }
          },
        });
        setGoogleReady(true);
      }
    };
    if (w.google?.accounts?.id) {
      mountGoogle();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = mountGoogle;
    document.head.appendChild(script);
  }, [googleClientId, formBirthday, onSessionUpdate]);

  useEffect(() => {
    if (!googleReady) return;
    const btnEl = document.getElementById('ck-google-signin-btn');
    const w = window as unknown as {
      google?: {
        accounts?: {
          id?: { renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void };
        };
      };
    };
    if (btnEl && w.google?.accounts?.id) {
      btnEl.innerHTML = '';
      w.google.accounts.id.renderButton(btnEl, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        width: 280,
      });
    }
  }, [googleReady, showAuthSheet, member]);

  const stampsRequired = Math.max(4, Math.min(10, loyaltyConfig.stampsRequired || 10));
  const currentStamps = member?.stamps ?? 2;
  const currentPoints = member?.points ?? 50;
  const currentStreak = member?.weekStreak ?? 2;
  const weekCheckIns = useMemo(() => {
    if (member?.weekCheckIns?.length === 7) return member.weekCheckIns;
    return [true, true, false, false, false, false, false];
  }, [member]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleAuthSubmit = async (e: React.FormEvent, provider: 'email' | 'google' = 'email') => {
    e.preventDefault();
    setAuthError(null);
    if (!formEmail.trim() || !formEmail.includes('@')) {
      setAuthError('Veuillez saisir une adresse Gmail ou e-mail valide.');
      return;
    }
    setAuthLoading(true);
    try {
      const session = await authenticateLoyaltyMember({
        email: formEmail.trim(),
        name: formName.trim() || undefined,
        birthday: formBirthday || undefined,
        phone: formPhone.trim() || undefined,
        provider,
      });
      onSessionUpdate(session);
      setShowAuthSheet(false);
      setWalletStatusMsg(
        session.isNew
          ? `Bienvenue ! +${session.member.points} points & 1 tampon ajoutés.`
          : `Bon retour, ${session.member.name} !`
      );
      setTimeout(() => setWalletStatusMsg(null), 4000);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erreur de connexion.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleBrowserNotifications = async () => {
    if (!member) {
      setShowAuthSheet(true);
      return;
    }
    let browserPermission: NotificationPermission | 'unsupported' = 'unsupported';
    if (typeof Notification !== 'undefined') {
      browserPermission =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
    }
    const nextEnabled = !member.notificationsEnabled;
    const updated = await updateLoyaltyMember(member.id, {
      notificationsEnabled: nextEnabled,
      markNotificationsRead: true,
    });
    if (updated) onSessionUpdate(updated);

    if (nextEnabled && browserPermission === 'granted') {
      new Notification('Click’airouan Club activé !', {
        body: birthdayStatus?.isBirthdayNear
          ? `🎂 ${loyaltyConfig.birthdayGiftTitle}`
          : `Alertes anniversaire et points VIP activées pour ${member.name}.`,
        icon: store.iconUrl || '/images/brand/clickairouan-icon.png',
      });
    }
    setWalletStatusMsg(
      nextEnabled
        ? 'Notifications anniversaire & visites fréquentes activées !'
        : 'Notifications mises en pause.'
    );
    setTimeout(() => setWalletStatusMsg(null), 3500);
  };

  const generatePassPngDataUrl = async (): Promise<string> => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 1440;
    const ctx = canvas.getContext('2d')!;

    // Deep Emerald-Espresso Card Background
    const grad = ctx.createLinearGradient(0, 0, 960, 1440);
    grad.addColorStop(0, '#003F2F');
    grad.addColorStop(0.55, '#0F2A22');
    grad.addColorStop(1, '#3B2317');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 1440);

    // Subtle gold ambient glow
    const rad = ctx.createRadialGradient(780, 180, 20, 780, 180, 480);
    rad.addColorStop(0, 'rgba(223, 175, 113, 0.28)');
    rad.addColorStop(1, 'transparent');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 960, 1440);

    // Header brand + points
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

    // Stamps row summary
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
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', cx, cy + 12);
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

    // White QR container strip at bottom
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
    ctx.fillText(member?.name || 'Client Click’airouan', 536, 956);

    ctx.fillStyle = '#66706B';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('CARTE N°', 536, 1045);
    ctx.fillStyle = '#121715';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(member?.cardNumber || '4821 0937 5512', 536, 1098);

    ctx.fillStyle = '#BC7E34';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('● Scannez au comptoir Click’airouan', 536, 1185);

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '22px sans-serif';
    ctx.fillText(`${store.address} · ${loyaltyConfig.rewardTitle}`, 68, 1375);

    return canvas.toDataURL('image/png');
  };

  const handleWalletExport = async (platform: 'apple' | 'google' | 'png') => {
    if (!member) {
      setShowAuthSheet(true);
      return;
    }
    setDownloadingPass(platform);
    try {
      if (platform !== 'png') {
        const res = await requestNativeWalletPass(platform, member.id);
        setWalletStatusMsg(res.hint);
      } else {
        setWalletStatusMsg('Carte fidélité haute résolution téléchargée !');
      }
      const pngUrl = await generatePassPngDataUrl();
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `clickairouan-wallet-${member.cardNumber.replace(/\s+/g, '')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingPass(null);
      setTimeout(() => setWalletStatusMsg(null), 5000);
    }
  };

  const handleLogout = () => {
    saveLocalLoyaltyMember(null);
    onSessionUpdate({ member: null, notifications: [], birthdayStatus: null });
  };

  return (
    <motion.div
      key="wallet-view"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={SPRING_SMOOTH}
      className="min-h-[100dvh] pb-28 max-w-md mx-auto px-4 pt-4 sm:pt-6 space-y-4"
    >
      {/* Top Bar matching Wallet Reference */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BouncyButton
            onClick={onBack}
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
            aria-label="Retour au menu"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </BouncyButton>
          <div>
            <h1 className="font-serif-receipt text-[38px] leading-none text-[#121715] tracking-tight">
              Wallet
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <BouncyButton
            onClick={() => (member ? setCounterModalOpen(true) : setShowAuthSheet(true))}
            className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-[#121715] shadow-sm"
            aria-label="Afficher QR comptoir"
          >
            <ScanLine className="w-4.5 h-4.5" />
          </BouncyButton>
          <BouncyButton
            onClick={() => {
              if (member) {
                setFormName(member.name);
                setFormEmail(member.email);
                setFormBirthday(member.birthday || '');
                setFormPhone(member.phone || '');
              }
              setShowAuthSheet(true);
            }}
            className="w-10 h-10 rounded-full bg-[#121715] text-white flex items-center justify-center shadow-lg"
            aria-label="Compte / Ajouter carte"
          >
            <Plus className="w-5 h-5" />
          </BouncyButton>
        </div>
      </div>

      {/* Sub-header summary + offers pill (exact Screenshot reference!) */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-[#66706B]">
          3 cartes · <strong className="text-[#121715]">{currentPoints.toLocaleString()}</strong>{' '}
          points
        </span>
        <BouncyButton
          onClick={() => setShowOffersModal(true)}
          className="px-3 py-1 rounded-full glass-card border border-[#003F2F]/10 text-[11px] font-bold text-[#121715] flex items-center gap-1.5"
        >
          <Tag className="w-3 h-3 text-[#BC7E34]" />
          <span>{loyaltyConfig.offers?.length || 3} offres</span>
          <ChevronRight className="w-3 h-3 text-[#66706B]" />
        </BouncyButton>
      </div>

      {/* Status Toast / Smart Birthday Banner */}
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
                    ? `Joyeux Anniversaire ${member?.name} !`
                    : `Anniversaire dans ${birthdayStatus?.daysUntil} jour(s) !`)}
              </div>
              <p className="text-[11px] text-white/85 truncate mt-0.5">
                {walletStatusMsg ? loyaltyConfig.rewardTitle : loyaltyConfig.birthdayGiftTitle}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sign-in / Sign-up Invite Strip if guest */}
      {!member && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-[26px] p-4 border border-[#DFAF71]/40 space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-bold text-[#003F2F]">
                Activez votre Carte Fidélité Click’airouan
              </h2>
              <p className="text-[11px] text-[#66706B] leading-relaxed mt-0.5">
                Connectez votre Gmail pour cumuler des tampons automatiques à chaque commande,
                débloquer des boissons offertes et recevoir votre cadeau d’anniversaire.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <BouncyButton
              onClick={() => setShowAuthSheet(true)}
              className="flex-1 py-2.5 px-4 rounded-full bg-[#003F2F] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#003F2F]/20"
            >
              <Mail className="w-3.5 h-3.5 text-[#DFAF71]" />
              Connexion Gmail / Créer un compte
            </BouncyButton>
          </div>
        </motion.div>
      )}

      {/* ================= APPLE WALLET STACKED CARDS ================= */}
      <div className="space-y-3">
        {/* Stacked Card 1 Header (Birthday / Offers card peeking or expanded) */}
        <motion.div
          layout
          transition={SPRING_SMOOTH}
          onClick={() => setActiveCard('birthday')}
          className={`wallet-glint rounded-[26px] text-white cursor-pointer select-none shadow-[0_14px_30px_rgba(106,20,19,0.28)] border border-white/15 overflow-hidden ${
            activeCard === 'birthday' ? 'p-5' : 'px-4 py-3 -mb-5 pb-6'
          }`}
          style={{
            background: 'linear-gradient(135deg, #6A1413 0%, #8C1D1B 58%, #BC7E34 100%)',
          }}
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
              <span className="text-lg font-extrabold leading-none">
                {unreadCount > 0 ? `${unreadCount} NEW` : 'VIP'}
              </span>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {activeCard === 'birthday' && (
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
                          ? 'AUJOURD’HUI 🎉'
                          : birthdayStatus?.daysUntil !== null && birthdayStatus?.daysUntil !== undefined
                          ? `Dans ${birthdayStatus.daysUntil}j`
                          : member.birthday
                        : 'Non renseigné'}
                    </span>
                  </div>
                  <p className="text-xs text-white/90 font-medium">
                    {loyaltyConfig.birthdayGiftTitle}
                  </p>
                  {!member?.birthday && (
                    <button
                      type="button"
                      onClick={() => setShowAuthSheet(true)}
                      className="text-[11px] font-bold text-[#DFAF71] underline underline-offset-2 pt-1 cursor-pointer"
                    >
                      Ajouter ma date de naissance →
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <BouncyButton
                    onClick={handleToggleBrowserNotifications}
                    className="flex-1 py-2.5 px-3.5 rounded-full bg-white text-[#6A1413] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    {member?.notificationsEnabled
                      ? 'Notifications intelligentes actives'
                      : 'Activer les alertes anniversaire'}
                  </BouncyButton>
                </div>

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

        {/* Stacked Card 2 (Week Streak Gold Card matching Summit Club in reference 1!) */}
        <motion.div
          layout
          transition={SPRING_SMOOTH}
          onClick={() => setActiveCard('streak')}
          className={`wallet-glint rounded-[26px] text-[#1A1612] cursor-pointer select-none shadow-[0_14px_30px_rgba(188,126,52,0.3)] border border-white/35 overflow-hidden ${
            activeCard === 'streak' ? 'p-5' : 'px-4 py-3 -mb-5 pb-6'
          }`}
          style={{
            background: 'linear-gradient(145deg, #F5BE42 0%, #DFAF71 48%, #BC7E34 100%)',
          }}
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
                {member?.totalVisits ?? 1}
              </span>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {activeCard === 'streak' && (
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

                {/* 7-day streak bubbles matching Screenshot 1 */}
                <div className="flex items-center justify-between gap-1.5">
                  {WEEK_DAYS.map((day, idx) => {
                    const checked = weekCheckIns[idx];
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1.5">
                        <motion.div
                          initial={{ scale: 0.85 }}
                          animate={{ scale: 1 }}
                          transition={SPRING_BOUNCY}
                          className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                            checked
                              ? 'bg-[#1D1B18] border-[#1D1B18] text-[#F5BE42] shadow-md'
                              : 'border-[#1D1B18]/25 text-transparent bg-transparent'
                          }`}
                        >
                          <Check className="w-4.5 h-4.5 stroke-[2.8]" />
                        </motion.div>
                        <span className="text-[10px] font-bold text-[#1A1612]/70">{day}</span>
                      </div>
                    );
                  })}
                </div>

                <p className="text-xs font-semibold text-[#1A1612]/80">
                  {currentStreak} visite(s) cette semaine · continuez votre série VIP
                </p>

                {/* White QR Code Strip matching Screenshot */}
                {qrDataUrl && (
                  <div
                    onClick={() => setCounterModalOpen(true)}
                    className="rounded-[20px] bg-white p-3.5 flex items-center gap-3.5 shadow-md cursor-pointer"
                  >
                    <img
                      src={qrDataUrl}
                      alt="QR Fidélité"
                      className="w-20 h-20 object-contain shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                          MEMBRE
                        </span>
                        <span className="block text-sm font-extrabold text-[#121715] truncate">
                          {member?.name || 'Invité Click’airouan'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                          N° CARTE
                        </span>
                        <span className="font-mono-receipt text-xs font-bold text-[#121715]">
                          {member?.cardNumber || '4821 0937 5512'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#BC7E34]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F5BE42]" />
                        Scanner au comptoir
                      </span>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Main Card 3: Stamp Card (Espresso + Emerald Glossy Card matching Ember & Bean in reference 2!) */}
        <motion.div
          layout
          transition={SPRING_SMOOTH}
          onClick={() => setActiveCard('stamp')}
          className={`wallet-glint rounded-[28px] text-[#FAF8F3] cursor-pointer select-none shadow-[0_20px_44px_rgba(0,40,30,0.34)] border border-white/15 overflow-hidden ${
            activeCard === 'stamp' ? 'p-5' : 'px-4 py-3.5'
          }`}
          style={{
            background:
              'linear-gradient(140deg, #003F2F 0%, #1C2D24 45%, #4A2D1E 82%, #633D29 100%)',
          }}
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
            {activeCard === 'stamp' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="pt-4 space-y-4 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Stamp Header Row */}
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-[#DFAF71]/90">
                  <span>CARTE À TAMPONS</span>
                  <span className="font-mono-receipt text-xs text-white/90">
                    {currentStamps} / {stampsRequired}
                  </span>
                </div>

                {/* 10 Animated Circular Stamps (2 Rows of 5) */}
                <div className="grid grid-cols-5 gap-2.5">
                  {Array.from({ length: stampsRequired }, (_, idx) => {
                    const isStamped = idx < currentStamps;
                    const isNewest = justAwardedStamp && idx === currentStamps - 1;
                    const isLastFree = idx === stampsRequired - 1;

                    return (
                      <motion.div
                        key={idx}
                        initial={isNewest ? { scale: 2.1, rotate: -25, opacity: 0 } : false}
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

                <div className="flex items-center justify-between gap-2 text-xs text-white/90">
                  <span>
                    {member?.freeRewardsAvailable && member.freeRewardsAvailable > 0 ? (
                      <strong className="text-[#61CE70]">
                        🎉 {member.freeRewardsAvailable} boisson gratuite disponible !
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
                  </span>
                </div>

                {/* Crisp White Inner QR Strip matching Screenshot 2 */}
                {qrDataUrl && (
                  <BouncyButton
                    onClick={() => (member ? setCounterModalOpen(true) : setShowAuthSheet(true))}
                    className="w-full rounded-[20px] bg-white p-3.5 flex items-center gap-3.5 shadow-xl text-left"
                  >
                    <img
                      src={qrDataUrl}
                      alt="QR Fidélité"
                      className="w-20 h-20 object-contain shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                          MEMBRE
                        </span>
                        <span className="block text-sm font-extrabold text-[#121715] truncate">
                          {member ? member.name : 'Créez votre carte gratuite'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-widest text-[#66706B]">
                          CARTE N°
                        </span>
                        <span className="font-mono-receipt text-xs font-bold text-[#121715]">
                          {member?.cardNumber || '4821 0937 5512'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#BC7E34]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#BC7E34]" />
                        {member ? 'Scanner au comptoir' : 'Toucher pour activer'}
                      </span>
                    </div>
                  </BouncyButton>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Primary Action Strip below Expanded Card (matching Screenshot 2!) */}
      <div className="flex items-center gap-2.5 pt-1">
        <BouncyButton
          onClick={() => (member ? setCounterModalOpen(true) : setShowAuthSheet(true))}
          className="flex-1 py-3.5 px-5 rounded-full bg-[#4A2D1E] text-white font-bold text-xs shadow-lg shadow-[#4A2D1E]/25 flex items-center justify-center gap-2"
        >
          <QrCode className="w-4 h-4 text-[#DFAF71]" />
          {member ? 'Présenter au comptoir' : 'Activer & Collecter'}
        </BouncyButton>

        <BouncyButton
          onClick={() => setShowBackInfo((b) => !b)}
          className={`w-11 h-11 rounded-full glass-card flex items-center justify-center text-[#003F2F] border ${
            showBackInfo ? 'border-[#003F2F] bg-white' : 'border-[#003F2F]/10'
          }`}
          aria-label="Informations carte"
        >
          <Info className="w-4.5 h-4.5" />
        </BouncyButton>

        <BouncyButton
          onClick={() => handleWalletExport('png')}
          className="w-11 h-11 rounded-full glass-card flex items-center justify-center text-[#003F2F] border border-[#003F2F]/10"
          aria-label="Télécharger ma carte"
        >
          <Share2 className="w-4.5 h-4.5" />
        </BouncyButton>
      </div>

      {/* Apple Wallet & Google Wallet Integration Buttons */}
      <div className="glass-card rounded-[26px] p-4 space-y-2.5 border border-[#003F2F]/10">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#66706B] flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[#003F2F]" />
            Ajouter à votre téléphone
          </span>
          <span className="text-[10px] font-semibold text-[#61CE70] flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            Prêt hors-ligne
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <BouncyButton
            onClick={() => handleWalletExport('apple')}
            disabled={downloadingPass !== null}
            className="py-3 px-3 rounded-2xl bg-[#0D0F0E] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md"
          >
            <span className="text-base leading-none"></span>
            <span>{downloadingPass === 'apple' ? 'Préparation...' : 'Apple Wallet'}</span>
          </BouncyButton>

          <BouncyButton
            onClick={() => handleWalletExport('google')}
            disabled={downloadingPass !== null}
            className="py-3 px-3 rounded-2xl bg-[#1F2429] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md border border-white/10"
          >
            <Download className="w-3.5 h-3.5 text-[#61CE70]" />
            <span>{downloadingPass === 'google' ? 'Préparation...' : 'Google Wallet'}</span>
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
                • <strong className="text-[#003F2F]">Règle :</strong> +
                {loyaltyConfig.pointsPerDt} points / 1 DT dépensé + 1 tampon par commande validée.
              </p>
              <p>
                • <strong className="text-[#003F2F]">Anniversaire :</strong>{' '}
                {loyaltyConfig.birthdayGiftTitle} (valable J-{loyaltyConfig.birthdayWindowDays}).
              </p>
              {member && (
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[10px]">Connecté : {member.email}</span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 text-[#6A1413] font-bold cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    Déconnexion
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ============= SHOW AT THE COUNTER QR SHEET (Screenshot 3!) ============= */}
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

              {qrDataUrl && (
                <div className="mx-auto w-60 h-60 rounded-[28px] border-2 border-[#4A2D1E]/20 bg-white p-4 shadow-xl flex items-center justify-center">
                  <img
                    src={qrDataUrl}
                    alt="QR Code Comptoir"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}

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

      {/* ============= OFFERS DRAWER ============= */}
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
              className="w-full sm:max-w-md rounded-t-[34px] sm:rounded-[34px] glass-panel bg-[#F8F6F0]/95 p-6 space-y-4 safe-pb"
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
                    className="glass-card rounded-[22px] p-4 flex items-start justify-between gap-3 border border-[#003F2F]/8"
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

      {/* ============= GMAIL / ACCOUNT & BIRTHDAY SIGN-IN MODAL ============= */}
      <AnimatePresence>
        {showAuthSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAuthSheet(false)}
            className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={SPRING_SMOOTH}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-[34px] sm:rounded-[34px] glass-panel bg-[#F8F6F0]/95 p-6 space-y-4 safe-pb max-h-[90dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#BC7E34]">
                    Compte Fidélité
                  </span>
                  <h3 className="font-serif-receipt text-3xl text-[#003F2F]">
                    {member ? 'Mon Profil Club' : 'Rejoindre avec Gmail'}
                  </h3>
                </div>
                <BouncyButton
                  onClick={() => setShowAuthSheet(false)}
                  className="w-9 h-9 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </BouncyButton>
              </div>

              {googleClientId && (
                <div className="flex flex-col items-center gap-2 pb-1">
                  <div id="ck-google-signin-btn" className="min-h-[42px]" />
                  <span className="text-[10px] uppercase tracking-widest text-[#66706B]">
                    ou avec votre adresse Gmail / E-mail
                  </span>
                </div>
              )}

              <form onSubmit={(e) => handleAuthSubmit(e, 'email')} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                    Adresse Gmail / E-mail *
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="exemple@gmail.com"
                    className="w-full rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/10 focus:outline-none focus:ring-2 focus:ring-[#DFAF71]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                    Nom complet
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Votre prénom & nom"
                    className="w-full rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/10 focus:outline-none focus:ring-2 focus:ring-[#DFAF71]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                      Date d’anniversaire 🎂
                    </label>
                    <input
                      type="date"
                      value={formBirthday}
                      onChange={(e) => setFormBirthday(e.target.value)}
                      className="w-full rounded-2xl bg-white px-3 py-3 text-xs text-[#003F2F] border border-[#003F2F]/10 focus:outline-none focus:ring-2 focus:ring-[#DFAF71]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                      Téléphone
                    </label>
                    <input
                      type="tel"
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="+216 ..."
                      className="w-full rounded-2xl bg-white px-3 py-3 text-xs text-[#003F2F] border border-[#003F2F]/10 focus:outline-none focus:ring-2 focus:ring-[#DFAF71]"
                    />
                  </div>
                </div>

                {authError && (
                  <p className="text-xs font-semibold text-[#6A1413]">{authError}</p>
                )}

                <BouncyButton
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 rounded-full bg-[#003F2F] text-white font-bold text-sm shadow-xl shadow-[#003F2F]/25 flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4 text-[#DFAF71]" />
                  {authLoading
                    ? 'Activation en cours...'
                    : member
                    ? 'Mettre à jour ma carte'
                    : 'Créer ma Carte Fidélité Click’airouan'}
                </BouncyButton>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
