import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Cake,
  CreditCard,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Sparkles,
  User,
} from 'lucide-react';
import type {
  AppLang,
  LoyaltyConfig,
  LoyaltyMember,
  LoyaltyNotification,
  StoreConfig,
} from '../types';
import { BackButton, BouncyButton, RollingNumber, SPRING_BOUNCY, SPRING_SMOOTH } from './Bouncy';
import { ShimmerImage } from './Skeletons';
import { useT } from '../i18n';
import {
  authenticateLoyaltyMember,
  confirmPasswordReset,
  requestPasswordReset,
  type LoyaltyBirthdayStatus,
} from '../services/menuApi';

interface ClientAuthViewProps {
  store: StoreConfig;
  lang: AppLang;
  localFavorites: string[];
  member?: LoyaltyMember | null;
  onOpenWallet?: () => void;
  onLogout?: () => void;
  onAuthSuccess: (payload: {
    member: LoyaltyMember;
    loyaltyConfig: LoyaltyConfig;
    notifications: LoyaltyNotification[];
    birthdayStatus: LoyaltyBirthdayStatus;
  }) => void;
  onBack: () => void;
}

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 shrink-0">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.17 7.21 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.03 14.04c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.22H1.03A11.96 11.96 0 0 0 0 11.7c0 1.94.46 3.77 1.03 5.48l4-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.53c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.09 15.29 0 12 0 7.21 0 3.04 2.83 1.03 6.22l4 3.14c.98-2.94 3.73-4.83 6.97-4.83z"
    />
  </svg>
);

const AppleMark = () => (
  <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-current shrink-0">
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
  </svg>
);

export const ClientAuthView: React.FC<ClientAuthViewProps> = ({
  store,
  lang,
  localFavorites,
  member,
  onOpenWallet,
  onLogout,
  onAuthSuccess,
  onBack,
}) => {
  const t = useT(lang);
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [name, setName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetNewPwd, setResetNewPwd] = useState('');
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  const appleClientId = (import.meta.env.VITE_APPLE_CLIENT_ID as string | undefined)?.trim();

  useEffect(() => {
    if (googleClientId && !document.getElementById('ck-gis-script')) {
      const s = document.createElement('script');
      s.id = 'ck-gis-script';
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
    if (appleClientId && !document.getElementById('ck-apple-script')) {
      const s = document.createElement('script');
      s.id = 'ck-apple-script';
      s.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
  }, [googleClientId, appleClientId]);

  const handleGoogleOAuth = async () => {
    setError(null);
    setOauthNotice(null);
    const w = window as unknown as {
      google?: {
        accounts?: {
          oauth2?: {
            initTokenClient: (cfg: {
              client_id: string;
              scope: string;
              callback: (resp: { access_token?: string; error?: string }) => void;
            }) => { requestAccessToken: () => void };
          };
        };
      };
    };

    if (googleClientId) {
      setLoading(true);
      for (let i = 0; i < 16 && !w.google?.accounts?.oauth2; i++) {
        await new Promise((r) => setTimeout(r, 150));
      }
      if (w.google?.accounts?.oauth2) {
        try {
          const client = w.google.accounts.oauth2.initTokenClient({
            client_id: googleClientId,
            scope: 'openid email profile',
            callback: async (resp) => {
              if (!resp.access_token) {
                setLoading(false);
                setError(
                  lang === 'ar'
                    ? 'تم إلغاء تسجيل الدخول عبر Google.'
                    : lang === 'en'
                    ? 'Google authorization canceled.'
                    : 'Autorisation Google annulée.'
                );
                return;
              }
              try {
                const session = await authenticateLoyaltyMember({
                  mode: 'oauth',
                  provider: 'google',
                  googleAccessToken: resp.access_token,
                  localFavorites,
                });
                setSwitchingAccount(false);
                onAuthSuccess(session);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Google OAuth error.');
              } finally {
                setLoading(false);
              }
            },
          });
          client.requestAccessToken();
          return;
        } catch {
          setLoading(false);
        }
      } else {
        setLoading(false);
        setOauthNotice(
          lang === 'ar'
            ? 'تعذر فتح نافذة Google الآن. تأكد من السماح بالنوافذ المنبثقة أو استخدم البريد الإلكتروني أدناه.'
            : lang === 'en'
            ? 'Google sign-in popup could not open right now. Allow popups or sign in via email below.'
            : 'La fenêtre Google n’a pas pu s’ouvrir. Autorisez les pop-ups ou utilisez votre e-mail ci-dessous.'
        );
        return;
      }
    }

    setOauthNotice(
      lang === 'ar'
        ? 'سجّل الدخول ببريدك الإلكتروني وكلمة المرور أدناه.'
        : lang === 'en'
        ? 'Sign in with your email and password below.'
        : 'Connectez-vous directement avec votre e-mail ci-dessous.'
    );
    setMode('signup');
    if (!email.includes('@')) setEmail('');
  };

  const handleAppleOAuth = async () => {
    setError(null);
    setOauthNotice(null);
    const w = window as unknown as {
      AppleID?: {
        auth?: {
          init: (cfg: Record<string, unknown>) => void;
          signIn: () => Promise<{
            authorization?: { id_token?: string };
            user?: { name?: { firstName?: string; lastName?: string } };
          }>;
        };
      };
    };

    if (appleClientId) {
      setLoading(true);
      for (let i = 0; i < 16 && !w.AppleID?.auth; i++) {
        await new Promise((r) => setTimeout(r, 150));
      }
      if (w.AppleID?.auth) {
        try {
          w.AppleID.auth.init({
            clientId: appleClientId,
            scope: 'name email',
            redirectURI: window.location.origin,
            usePopup: true,
          });
          const appleResp = await w.AppleID.auth.signIn();
          const idToken = appleResp?.authorization?.id_token;
          if (idToken) {
            const session = await authenticateLoyaltyMember({
              mode: 'oauth',
              provider: 'apple',
              appleIdentityToken: idToken,
              appleUser: appleResp.user,
              localFavorites,
            });
            setSwitchingAccount(false);
            onAuthSuccess(session);
            return;
          }
        } catch {
          setError(
            lang === 'ar'
              ? 'تعذر الاتصال بحساب Apple.'
              : lang === 'en'
              ? 'Apple Sign In canceled.'
              : 'Connexion Apple interrompue.'
          );
        } finally {
          setLoading(false);
        }
        return;
      }
      setLoading(false);
    }

    setOauthNotice(
      lang === 'ar'
        ? 'يتطلب تسجيل الدخول الرسمي عبر Apple تفعيل خدمة Apple Developer. يمكنك الدخول عبر Google أو البريد الإلكتروني أدناه.'
        : lang === 'en'
        ? 'Native Sign in with Apple requires an Apple Developer Services ID. Use Google or your email below.'
        : 'La connexion Apple native nécessite un compte Apple Developer. Utilisez Google ou votre e-mail ci-dessous.'
    );
    setMode('signup');
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError(t.authValidationNameEmail);
      return;
    }
    if (password.trim().length < 4) {
      setError(lang === 'ar' ? 'كلمة المرور قصيرة جداً (4 أحرف على الأقل).' : lang === 'en' ? 'Minimum 4 characters required.' : 'Mot de passe requis (4 caractères minimum).');
      return;
    }
    setLoading(true);
    try {
      const session = await authenticateLoyaltyMember({
        mode,
        email: email.trim(),
        password: password.trim(),
        name: mode === 'signup' ? name.trim() || undefined : undefined,
        birthday: mode === 'signup' ? birthday || undefined : undefined,
        phone: mode === 'signup' ? phone.trim() || undefined : undefined,
        provider: 'email',
        localFavorites,
      });
      setSwitchingAccount(false);
      onAuthSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’authentification.');
    } finally {
      setLoading(false);
    }
  };

  const showMemberSummary = Boolean(member && !switchingAccount);

  return (
    <motion.div
      key="client-auth-view"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={SPRING_SMOOTH}
      className="min-h-[100dvh] pb-20 max-w-md mx-auto px-4 pt-5 space-y-5"
    >
      {/* Clean Header */}
      <div className="flex items-center justify-between">
        <BackButton
          onClick={onBack}
          className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
          aria-label={t.backLabel}
        />

        <ShimmerImage
          src={store.iconUrl || store.logoUrl || '/images/brand/clickairouan-icon.png'}
          alt={store.name}
          loading="eager"
          wrapperClassName="w-9 h-9 rounded-xl shrink-0"
          className="w-full h-full object-contain"
        />
        <div className="w-9" />
      </div>

      {/* Signed-in Member Account Card */}
      {showMemberSummary && member ? (
        <div className="glass-card rounded-[32px] p-5 sm:p-6 space-y-5 border border-[#003F2F]/12 shadow-xl">
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#BC7E34]">
              {store.name}
            </span>
            <h1 className="font-serif-receipt text-[32px] leading-none text-[#003F2F]">
              {t.authAccountTitle}
            </h1>
            <p className="text-xs text-[#66706B] pt-1">{t.authSignedInAs}</p>
          </div>

          <div className="rounded-[24px] bg-gradient-to-br from-[#003F2F] via-[#0B533F] to-[#1A3429] text-white p-5 space-y-4 shadow-lg">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#DFAF71] text-[#003F2F] flex items-center justify-center font-extrabold text-lg shrink-0">
                {member.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-base font-extrabold truncate">{member.name}</div>
                <div className="text-xs text-white/75 truncate">{member.email}</div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="rounded-2xl bg-white/10 py-2.5 px-2">
                <div className="text-lg font-extrabold text-[#DFAF71] inline-flex items-center justify-center">
                  <RollingNumber value={member.stamps} />
                  <span>/10</span>
                </div>
                <div className="text-[10px] text-white/75 uppercase">{t.walletStampsLabel}</div>
              </div>
              <div className="rounded-2xl bg-white/10 py-2.5 px-2">
                <div className="text-lg font-extrabold text-white">
                  <RollingNumber value={member.points} />
                </div>
                <div className="text-[10px] text-white/75 uppercase">{t.walletPointsLabel}</div>
              </div>
              <div className="rounded-2xl bg-white/10 py-2.5 px-2">
                <div className="text-lg font-extrabold text-[#61CE70]">
                  <RollingNumber value={member.totalVisits ?? 0} />
                </div>
                <div className="text-[10px] text-white/75 uppercase">{t.walletVisitsLabel}</div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {onOpenWallet && (
              <BouncyButton
                onClick={onOpenWallet}
                className="w-full py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-extrabold text-sm shadow-lg shadow-[#003F2F]/20 flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4.5 h-4.5" />
                <span>{t.authOpenWallet}</span>
              </BouncyButton>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <BouncyButton
                onClick={() => setSwitchingAccount(true)}
                className="py-3 rounded-full glass-card text-xs font-bold text-[#003F2F] flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#BC7E34]" />
                <span>{t.authSwitchAccount}</span>
              </BouncyButton>

              {onLogout && (
                <BouncyButton
                  onClick={() => {
                    onLogout();
                    setSwitchingAccount(false);
                  }}
                  className="py-3 rounded-full bg-[#6A1413] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-[#6A1413]/25"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.authLogout}</span>
                </BouncyButton>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-card rounded-[32px] p-5 sm:p-6 space-y-5 border border-[#003F2F]/12 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#BC7E34]">
                {store.name}
              </span>
              <h1 className="font-serif-receipt text-[32px] leading-none text-[#003F2F]">
                {t.authTitle}
              </h1>
              <p className="text-xs text-[#66706B] leading-relaxed pt-1">{t.authSubtitle}</p>
            </div>
            {member && switchingAccount && (
              <BackButton
                onClick={() => setSwitchingAccount(false)}
                iconClassName="w-4 h-4"
                aria-label={t.backLabel}
                className="w-9 h-9 rounded-full bg-[#003F2F]/8 text-[#003F2F] flex items-center justify-center shrink-0"
              />
            )}
          </div>

          {/* Mode Segmented Pill */}
          <div className="grid grid-cols-2 gap-1.5 bg-[#003F2F]/7 p-1 rounded-full">
            <BouncyButton
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2.5 rounded-full text-xs font-bold transition-all ${
                mode === 'signup'
                  ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                  : 'text-[#003F2F]/70'
              }`}
            >
              {t.registerTab}
            </BouncyButton>
            <BouncyButton
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2.5 rounded-full text-xs font-bold transition-all ${
                mode === 'login'
                  ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                  : 'text-[#003F2F]/70'
              }`}
            >
              {t.loginTab}
            </BouncyButton>
          </div>

          {/* One-Tap OAuth Buttons (Apple & Google) */}
          <div className="space-y-2.5">
            <BouncyButton
              type="button"
              onClick={handleAppleOAuth}
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-full bg-[#0D0F0E] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 shadow-md"
            >
              <AppleMark />
              <span>{t.authAppleBtn}</span>
            </BouncyButton>

            <BouncyButton
              type="button"
              onClick={handleGoogleOAuth}
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-full bg-white text-[#121715] border border-[#003F2F]/20 text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 shadow-sm"
            >
              <GoogleMark />
              <span>{t.authGoogleBtn}</span>
            </BouncyButton>
          </div>

          <AnimatePresence>
            {oauthNotice && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="rounded-2xl bg-[#DFAF71]/20 border border-[#BC7E34]/30 px-3.5 py-2.5 text-[11px] text-[#003F2F] flex items-start gap-2 overflow-hidden"
              >
                <Info className="w-4 h-4 text-[#BC7E34] shrink-0 mt-0.5" />
                <span>{oauthNotice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#003F2F]/10" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#66706B]">
              {t.authOrEmail}
            </span>
            <div className="h-px flex-1 bg-[#003F2F]/10" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                  <User className="w-3.5 h-3.5 text-[#BC7E34]" />
                  {t.authFullName}
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.authFullNamePlaceholder}
                  className="w-full min-w-0 box-border rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
                />
              </div>
            )}

            <div className="space-y-1.5 min-w-0">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                <Mail className="w-3.5 h-3.5 text-[#BC7E34]" />
                {t.authEmail}
              </label>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.authEmailPlaceholder}
                className="w-full min-w-0 box-border rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                  <Lock className="w-3.5 h-3.5 text-[#BC7E34]" />
                  {lang === 'ar' ? 'كلمة المرور' : lang === 'en' ? 'Password' : 'Mot de passe'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetOpen((v) => !v);
                      setResetMsg(null);
                    }}
                    className="text-[11px] font-semibold text-[#BC7E34] hover:text-[#003F2F] transition-colors"
                  >
                    {t.authForgotPasswordBtn}
                  </button>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full min-w-0 box-border rounded-2xl bg-white ps-4 pe-11 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute end-3 text-[#66706B] hover:text-[#003F2F]"
                  aria-label="Toggle password"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'login' && resetOpen && (
              <div className="rounded-2xl bg-[#003F2F]/[0.04] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#003F2F] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#BC7E34]" />
                  {t.authResetTitle}
                </p>
                {!resetCodeSent ? (
                  <BouncyButton
                    type="button"
                    disabled={resetBusy}
                    onClick={async () => {
                      if (!email.trim() || !email.includes('@')) {
                        setResetMsg(t.authValidationNameEmail);
                        return;
                      }
                      setResetBusy(true);
                      setResetMsg(null);
                      try {
                        await requestPasswordReset(email.trim());
                        setResetCodeSent(true);
                        setResetMsg(t.authResetSendCode);
                      } catch (err) {
                        setResetMsg(err instanceof Error ? err.message : 'Erreur');
                      } finally {
                        setResetBusy(false);
                      }
                    }}
                    className="w-full py-2.5 px-3 rounded-full bg-white text-[#003F2F] text-xs font-bold shadow-xs"
                  >
                    {resetBusy ? '...' : t.authResetSendCode}
                  </BouncyButton>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder={t.authResetCodePlaceholder}
                      className="w-full box-border rounded-xl bg-white px-3 py-2 text-xs text-[#003F2F]"
                    />
                    <input
                      type="password"
                      value={resetNewPwd}
                      onChange={(e) => setResetNewPwd(e.target.value)}
                      placeholder={t.authResetNewPassPlaceholder}
                      className="w-full box-border rounded-xl bg-white px-3 py-2 text-xs text-[#003F2F]"
                    />
                    <BouncyButton
                      type="button"
                      disabled={resetBusy}
                      onClick={async () => {
                        setResetBusy(true);
                        setResetMsg(null);
                        try {
                          await confirmPasswordReset({
                            email: email.trim(),
                            code: resetCode.trim(),
                            newPassword: resetNewPwd,
                          });
                          setPassword(resetNewPwd);
                          setResetOpen(false);
                          setResetCodeSent(false);
                          setResetCode('');
                          setResetNewPwd('');
                        } catch (err) {
                          setResetMsg(err instanceof Error ? err.message : 'Erreur');
                        } finally {
                          setResetBusy(false);
                        }
                      }}
                      className="w-full py-2.5 px-3 rounded-full bg-[#003F2F] text-white text-xs font-bold"
                    >
                      {resetBusy ? '...' : t.authResetConfirmBtn}
                    </BouncyButton>
                  </div>
                )}
                {resetMsg && <p className="text-[11px] font-medium text-[#BC7E34]">{resetMsg}</p>}
              </div>
            )}

            {mode === 'signup' && (
              <div className="space-y-3.5 pt-0.5">
                <div className="space-y-1.5 min-w-0">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                    <Cake className="w-3.5 h-3.5 text-[#BC7E34]" />
                    {t.authBirthDate}
                  </label>
                  <input
                    type="date"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    className="w-full min-w-0 box-border appearance-none rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                    <Phone className="w-3.5 h-3.5 text-[#BC7E34]" />
                    {t.authPhoneOptional}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+216 55 000 000"
                    className="w-full min-w-0 box-border rounded-2xl bg-white px-4 py-3 text-sm text-[#003F2F] border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]"
                  />
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs font-semibold text-[#6A1413] bg-[#6A1413]/8 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <BouncyButton
              type="submit"
              disabled={loading}
              transition={SPRING_BOUNCY}
              className="w-full py-3.5 rounded-full bg-[#003F2F] text-white font-bold text-sm shadow-xl shadow-[#003F2F]/25 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-[#DFAF71]" />
              <span>
                {loading ? '...' : mode === 'login' ? t.authSubmitLogin : t.authSubmitRegister}
              </span>
            </BouncyButton>
          </form>
        </div>
      )}
    </motion.div>
  );
};
