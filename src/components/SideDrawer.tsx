import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BellRing,
  CreditCard,
  Globe,
  Languages,
  LogIn,
  MapPin,
  Phone,
  Sparkles,
  Star,
  UtensilsCrossed,
  Wifi,
  X,
} from 'lucide-react';
import type { AppLang, LoyaltyMember, StoreConfig } from '../types';
import { BouncyButton, SPRING_BOUNCY, SPRING_SMOOTH } from './Bouncy';
import { useT } from '../i18n';

const GOOGLE_MAPS_URL =
  "https://www.google.com/maps/search/click'airouan+store/data=!4m2!3m1!1s0x12fdc5d99c364b59:0xc9bd9d897b495674";
const GOOGLE_REVIEW_URL =
  'https://search.google.com/local/writereview?placeid=ChIJWUs2nNnF_RIRdFZJe4mdvck';

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-none stroke-current" strokeWidth="2">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-current">
    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.5-1.5h1.7V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.5v3h2.8v8h3.2z" />
  </svg>
);

interface SideDrawerProps {
  open: boolean;
  store: StoreConfig;
  lang: AppLang;
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  loyaltyMember?: LoyaltyMember | null;
  onChangeLang: (lang: AppLang) => void;
  onClose: () => void;
  onOpenTablePicker: () => void;
  onOpenWallet: () => void;
  onOpenAuth: () => void;
  onOpenWifi: () => void;
  onOpenWaiterCall: () => void;
  onGoBrowse: () => void;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  open,
  store,
  lang,
  tableNumber,
  serviceMode,
  loyaltyMember,
  onChangeLang,
  onClose,
  onOpenTablePicker,
  onOpenWallet,
  onOpenAuth,
  onOpenWifi,
  onOpenWaiterCall,
  onGoBrowse,
}) => {
  const t = useT(lang);
  const [translateOpen, setTranslateOpen] = useState(false);

  const fbUrl = store.facebookUrl || 'https://www.facebook.com/profile.php?id=61553492957028';
  const igUrl = store.instagramUrl || 'https://www.instagram.com/clickairouanstore/';
  const webUrl = store.websiteUrl || 'https://clickairouan.com';
  const cleanPhoneHref = `tel:${(store.phone || '+21600000000').replace(/[^\d+]/g, '')}`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 glass-overlay flex justify-end"
        >
          <motion.aside
            initial={{ x: lang === 'ar' ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: lang === 'ar' ? '-100%' : '100%' }}
            transition={SPRING_SMOOTH}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[345px] h-full glass-panel bg-[#F8F6F0]/95 shadow-2xl border-s border-white/80 p-5 flex flex-col justify-between overflow-y-auto"
          >
            <div className="space-y-4">
              {/* Brand Top + Animated Translate Orb & Close Orb */}
              <div className="flex items-center justify-between gap-2">
                <img
                  src={store.logoUrl || '/images/brand/clickairouan-logo-horizontal.png'}
                  alt={store.name}
                  className="h-9 object-contain"
                />
                <div className="flex items-center gap-2">
                  <BouncyButton
                    onClick={() => setTranslateOpen((prev) => !prev)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shadow-xs ${
                      translateOpen
                        ? 'bg-[#003F2F] text-[#DFAF71]'
                        : 'glass-card text-[#003F2F]'
                    }`}
                    aria-label={t.languageLabel}
                    aria-expanded={translateOpen}
                  >
                    <motion.span
                      animate={{ rotate: translateOpen ? 180 : 0 }}
                      transition={SPRING_BOUNCY}
                      className="flex items-center justify-center"
                    >
                      <Languages className="w-4 h-4" />
                    </motion.span>
                  </BouncyButton>

                  <BouncyButton
                    onClick={onClose}
                    className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
                    aria-label={t.closeLabel}
                  >
                    <motion.span
                      whileHover={{ rotate: 90 }}
                      whileTap={{ scale: 0.85, rotate: 90 }}
                      transition={SPRING_BOUNCY}
                      className="flex items-center justify-center"
                    >
                      <X className="w-4.5 h-4.5" />
                    </motion.span>
                  </BouncyButton>
                </div>
              </div>

              {/* Animated Popover Language Selector triggered by Translate Icon */}
              <AnimatePresence>
                {translateOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.94, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -6, scale: 0.95, filter: 'blur(6px)' }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="glass-card rounded-full p-2 grid grid-cols-3 gap-1.5 border border-[#003F2F]/12 shadow-md"
                  >
                    {(
                      [
                        ['fr', 'FR'],
                        ['en', 'EN'],
                        ['ar', 'العربية'],
                      ] as [AppLang, string][]
                    ).map(([code, label]) => (
                      <BouncyButton
                        key={code}
                        onClick={() => {
                          onChangeLang(code);
                          setTranslateOpen(false);
                        }}
                        className={`py-2.5 rounded-full text-xs font-bold transition-colors ${
                          lang === code
                            ? 'bg-[#003F2F] text-[#DFAF71] shadow-xs'
                            : 'text-[#003F2F]/80 hover:bg-white'
                        }`}
                      >
                        {label}
                      </BouncyButton>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Current Table Banner */}
              <div className="rounded-[24px] bg-[#003F2F] text-white p-4 space-y-2.5 shadow-xl shadow-[#003F2F]/20">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-[#DFAF71] font-bold">
                    {t.tableService}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#61CE70]/25 text-[#61CE70] text-[10px] font-bold">
                    {t.openToAll}
                  </span>
                </div>
                <div className="text-2xl font-bold">
                  {serviceMode === 'counter' ? t.counter : `${t.table} N° ${tableNumber}`}
                </div>
                <BouncyButton
                  onClick={() => {
                    onClose();
                    onOpenTablePicker();
                  }}
                  className="w-full py-2.5 rounded-full bg-[#DFAF71] text-[#003F2F] text-xs font-extrabold"
                >
                  {t.changeTable}
                </BouncyButton>
              </div>

              {/* Client Club / Login & In-Cafe Utilities */}
              <nav className="space-y-2">
                {loyaltyMember ? (
                  <BouncyButton
                    onClick={() => {
                      onClose();
                      onOpenWallet();
                    }}
                    className="w-full px-4 py-3.5 rounded-2xl bg-gradient-to-r from-[#4A2D1E] to-[#003F2F] text-white text-start flex items-center justify-between shadow-md"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CreditCard className="w-4.5 h-4.5 text-[#DFAF71] shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-sm font-bold leading-tight truncate">
                          {loyaltyMember.name}
                        </span>
                        <span className="block text-[10px] text-white/75">
                          {loyaltyMember.stamps}/10 · {loyaltyMember.points} pts
                        </span>
                      </div>
                    </div>
                    <Sparkles className="w-4 h-4 text-[#DFAF71] shrink-0" />
                  </BouncyButton>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <BouncyButton
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="px-3 py-3 rounded-2xl bg-[#003F2F] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <LogIn className="w-4 h-4 text-[#DFAF71]" />
                      <span>{t.loginTab}</span>
                    </BouncyButton>
                    <BouncyButton
                      onClick={() => {
                        onClose();
                        onOpenWallet();
                      }}
                      className="px-3 py-3 rounded-2xl bg-[#4A2D1E] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <CreditCard className="w-4 h-4 text-[#DFAF71]" />
                      <span>{t.walletTitle}</span>
                    </BouncyButton>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <BouncyButton
                    onClick={() => {
                      onClose();
                      onOpenWifi();
                    }}
                    className="px-3 py-3 rounded-2xl glass-card text-xs font-bold text-[#003F2F] flex items-center justify-center gap-2"
                  >
                    <Wifi className="w-4 h-4 text-[#BC7E34]" />
                    <span>{t.wifiBtn}</span>
                  </BouncyButton>
                  <BouncyButton
                    onClick={() => {
                      onClose();
                      onOpenWaiterCall();
                    }}
                    className="px-3 py-3 rounded-2xl glass-card text-xs font-bold text-[#6A1413] flex items-center justify-center gap-2"
                  >
                    <BellRing className="w-4 h-4" />
                    <span>{t.waiterBtn}</span>
                  </BouncyButton>
                </div>

                <BouncyButton
                  onClick={() => {
                    onClose();
                    onGoBrowse();
                  }}
                  className="w-full px-4 py-3 rounded-2xl glass-card text-start text-sm font-semibold text-[#003F2F] flex items-center gap-3"
                >
                  <UtensilsCrossed className="w-4 h-4 text-[#BC7E34]" />
                  <span>{t.allMenuBtn}</span>
                </BouncyButton>
              </nav>

              {/* Clickable Google Maps Location & Direct Call Card */}
              <div className="glass-card rounded-[24px] p-3.5 space-y-2.5 border border-[#003F2F]/10">
                <a
                  href={GOOGLE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white/80 hover:bg-white transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#BC7E34]">
                        {t.mapDirectionsBtn}
                      </div>
                      <div className="text-xs font-semibold text-[#003F2F] truncate">
                        {store.address}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#003F2F]/60 group-hover:text-[#003F2F] shrink-0" />
                </a>

                <a
                  href={cleanPhoneHref}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white/80 hover:bg-white transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#DFAF71]/25 text-[#003F2F] flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4 text-[#003F2F]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#BC7E34]">
                        {t.callUsBtn}
                      </div>
                      <div dir="ltr" className="text-xs font-bold text-[#003F2F]">
                        {store.phone}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#003F2F]/60 group-hover:text-[#003F2F] shrink-0" />
                </a>
              </div>

              {/* Designed Google Review Card */}
              <a
                href={GOOGLE_REVIEW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-[24px] p-4 bg-gradient-to-br from-[#003F2F] via-[#0B513E] to-[#163127] text-white shadow-lg shadow-[#003F2F]/18 border border-[#DFAF71]/25 hover:scale-[1.01] active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-[#DFAF71] text-[#DFAF71]" />
                    ))}
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#DFAF71]" />
                </div>
                <div className="text-sm font-extrabold text-white leading-tight">
                  {t.googleReviewTitle}
                </div>
                <p className="text-[11px] text-white/75 mt-0.5 leading-snug">
                  {t.googleReviewSubtitle}
                </p>
                <span className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-1.5 rounded-full bg-[#DFAF71] text-[#003F2F] text-[11px] font-extrabold">
                  {t.googleReviewCta}
                </span>
              </a>

              {/* Icon-Only Social Buttons */}
              <div className="flex items-center justify-center gap-3 pt-1">
                <a
                  href={igUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-11 h-11 rounded-full glass-card text-[#003F2F] hover:text-[#6A1413] flex items-center justify-center shadow-sm transition-transform hover:scale-105 active:scale-95"
                  aria-label="Instagram Click’airouan"
                >
                  <InstagramIcon />
                </a>
                <a
                  href={fbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-11 h-11 rounded-full glass-card text-[#003F2F] hover:text-[#1877F2] flex items-center justify-center shadow-sm transition-transform hover:scale-105 active:scale-95"
                  aria-label="Facebook Click’airouan"
                >
                  <FacebookIcon />
                </a>
                <a
                  href={webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-11 h-11 rounded-full glass-card text-[#003F2F] hover:text-[#BC7E34] flex items-center justify-center shadow-sm transition-transform hover:scale-105 active:scale-95"
                  aria-label="Site clickairouan.com"
                >
                  <Globe className="w-4.5 h-4.5" />
                </a>
              </div>
            </div>

            <div className="pt-4 space-y-1 text-center text-[11px] text-[#66706B]">
              <div>
                {t.developedBy}{' '}
                <a
                  href={store.developerUrl || 'https://aziz-tounsi.github.io/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#003F2F] underline decoration-[#DFAF71] underline-offset-2"
                >
                  {store.developerName || 'Aziz Tounsi'}
                </a>
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface TablePickerModalProps {
  open: boolean;
  store: StoreConfig;
  lang: AppLang;
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  onSelectTable: (num: string) => void;
  onSelectMode: (mode: 'table' | 'counter') => void;
  onClose: () => void;
}

export const TablePickerModal: React.FC<TablePickerModalProps> = ({
  open,
  store,
  lang,
  tableNumber,
  serviceMode,
  onSelectTable,
  onSelectMode,
  onClose,
}) => {
  const t = useT(lang);
  const count = store.tableCount || 20;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: '100%', scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: '100%', scale: 0.96 }}
            transition={SPRING_SMOOTH}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-[34px] sm:rounded-[34px] glass-panel bg-[#F8F6F0]/95 shadow-2xl border border-white/85 p-6 space-y-5 safe-pb"
          >
            <div className="w-10 h-1 rounded-full bg-[#003F2F]/20 mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#BC7E34]">
                  {t.tableService}
                </span>
                <h3 className="font-serif-receipt text-3xl text-[#003F2F]">{t.changeTable}</h3>
              </div>
              <BouncyButton
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#003F2F]/8 text-[#003F2F] flex items-center justify-center"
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

            <div className="grid grid-cols-2 gap-2">
              <BouncyButton
                onClick={() => onSelectMode('table')}
                className={`py-2.5 px-4 rounded-full text-xs font-bold ${
                  serviceMode === 'table'
                    ? 'bg-[#003F2F] text-[#DFAF71]'
                    : 'glass-card text-[#003F2F]'
                }`}
              >
                {t.table}
              </BouncyButton>
              <BouncyButton
                onClick={() => {
                  onSelectMode('counter');
                  onClose();
                }}
                className={`py-2.5 px-4 rounded-full text-xs font-bold ${
                  serviceMode === 'counter'
                    ? 'bg-[#003F2F] text-[#DFAF71]'
                    : 'glass-card text-[#003F2F]'
                }`}
              >
                {t.counter}
              </BouncyButton>
            </div>

            <div className="grid grid-cols-5 gap-2 max-h-60 overflow-y-auto no-scrollbar py-1">
              {Array.from({ length: count }, (_, idx) => {
                const num = String(idx + 1).padStart(2, '0');
                const active = serviceMode === 'table' && tableNumber === num;
                return (
                  <BouncyButton
                    key={num}
                    onClick={() => {
                      onSelectTable(num);
                      onSelectMode('table');
                      onClose();
                    }}
                    className={`h-11 rounded-2xl text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-[#003F2F] text-[#DFAF71] shadow-md'
                        : 'glass-card text-[#003F2F] hover:bg-white'
                    }`}
                  >
                    T·{num}
                  </BouncyButton>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
