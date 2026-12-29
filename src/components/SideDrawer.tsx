import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BellRing,
  Clock,
  CreditCard,
  ExternalLink,
  Globe,
  MapPin,
  Phone,
  Sparkles,
  UtensilsCrossed,
  Wifi,
  X,
} from 'lucide-react';
import type { LoyaltyMember, StoreConfig } from '../types';
import { BouncyButton, SPRING_SMOOTH } from './Bouncy';

interface SideDrawerProps {
  open: boolean;
  store: StoreConfig;
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  loyaltyMember?: LoyaltyMember | null;
  onClose: () => void;
  onOpenTablePicker: () => void;
  onOpenWallet: () => void;
  onOpenWifi: () => void;
  onOpenWaiterCall: () => void;
  onGoHome: () => void;
  onGoBrowse: () => void;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  open,
  store,
  tableNumber,
  serviceMode,
  loyaltyMember,
  onClose,
  onOpenTablePicker,
  onOpenWallet,
  onOpenWifi,
  onOpenWaiterCall,
  onGoHome,
  onGoBrowse,
}) => {
  const fbUrl = store.facebookUrl || 'https://www.facebook.com/profile.php?id=61553492957028';
  const igUrl = store.instagramUrl || 'https://www.instagram.com/clickairouanstore/';
  const webUrl = store.websiteUrl || 'https://clickairouan.com';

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
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_SMOOTH}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] h-full glass-panel bg-[#F8F6F0]/95 shadow-2xl border-l border-white/80 p-5 flex flex-col justify-between overflow-y-auto"
          >
            <div className="space-y-5">
              {/* Brand Top */}
              <div className="flex items-center justify-between">
                <img
                  src={store.logoUrl || '/images/brand/clickairouan-logo-horizontal.png'}
                  alt={store.name}
                  className="h-9 object-contain"
                />
                <BouncyButton
                  onClick={onClose}
                  className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
                  aria-label="Fermer"
                >
                  <X className="w-4.5 h-4.5" />
                </BouncyButton>
              </div>

              {/* Current Table Banner */}
              <div className="rounded-[24px] bg-[#003F2F] text-white p-4 space-y-2.5 shadow-xl shadow-[#003F2F]/20">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-[#DFAF71] font-bold">
                    Votre Table Actuelle
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#61CE70]/25 text-[#61CE70] text-[10px] font-bold">
                    Sur place
                  </span>
                </div>
                <div className="text-2xl font-bold">
                  {serviceMode === 'counter' ? 'Retrait Comptoir' : `Table N° ${tableNumber}`}
                </div>
                <BouncyButton
                  onClick={() => {
                    onClose();
                    onOpenTablePicker();
                  }}
                  className="w-full py-2.5 rounded-full bg-[#DFAF71] text-[#003F2F] text-xs font-extrabold"
                >
                  Changer de table
                </BouncyButton>
              </div>

              {/* Navigation & Club Services */}
              <nav className="space-y-2">
                <BouncyButton
                  onClick={() => {
                    onClose();
                    onOpenWallet();
                  }}
                  className="w-full px-4 py-3.5 rounded-2xl bg-gradient-to-r from-[#4A2D1E] to-[#003F2F] text-white text-left flex items-center justify-between shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-4.5 h-4.5 text-[#DFAF71]" />
                    <div>
                      <span className="block text-sm font-bold leading-tight">
                        Carte Fidélité Wallet
                      </span>
                      <span className="block text-[10px] text-white/75">
                        {loyaltyMember
                          ? `${loyaltyMember.stamps}/10 tampons · ${loyaltyMember.points} pts`
                          : 'Tampons, QR & Anniversaire'}
                      </span>
                    </div>
                  </div>
                  <Sparkles className="w-4 h-4 text-[#DFAF71]" />
                </BouncyButton>

                <div className="grid grid-cols-2 gap-2">
                  <BouncyButton
                    onClick={() => {
                      onClose();
                      onOpenWifi();
                    }}
                    className="px-3.5 py-3 rounded-2xl glass-card text-left text-xs font-bold text-[#003F2F] flex items-center gap-2"
                  >
                    <Wifi className="w-4 h-4 text-[#BC7E34]" />
                    Wi-Fi Gratuit
                  </BouncyButton>
                  <BouncyButton
                    onClick={() => {
                      onClose();
                      onOpenWaiterCall();
                    }}
                    className="px-3.5 py-3 rounded-2xl glass-card text-left text-xs font-bold text-[#6A1413] flex items-center gap-2"
                  >
                    <BellRing className="w-4 h-4" />
                    Serveur
                  </BouncyButton>
                </div>

                <BouncyButton
                  onClick={() => {
                    onClose();
                    onGoHome();
                  }}
                  className="w-full px-4 py-3 rounded-2xl glass-card text-left text-sm font-semibold text-[#003F2F] flex items-center gap-3"
                >
                  <Sparkles className="w-4 h-4 text-[#BC7E34]" />
                  Accueil & Sélections
                </BouncyButton>

                <BouncyButton
                  onClick={() => {
                    onClose();
                    onGoBrowse();
                  }}
                  className="w-full px-4 py-3 rounded-2xl glass-card text-left text-sm font-semibold text-[#003F2F] flex items-center gap-3"
                >
                  <UtensilsCrossed className="w-4 h-4 text-[#BC7E34]" />
                  Toute la carte
                </BouncyButton>
              </nav>

              {/* Store Info */}
              <div className="glass-card rounded-[22px] p-4 space-y-2.5 text-xs text-[#66706B]">
                <div className="flex items-center gap-2 text-[#003F2F] font-semibold">
                  <Clock className="w-3.5 h-3.5 text-[#BC7E34]" />
                  <span>{store.hours}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#BC7E34]" />
                  <span>{store.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#BC7E34]" />
                  <span>{store.phone}</span>
                </div>
              </div>

              {/* Social Links */}
              <div className="flex items-center justify-center gap-2">
                <a
                  href={igUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 px-3 rounded-full glass-card text-center text-[11px] font-bold text-[#003F2F] hover:text-[#6A1413] flex items-center justify-center gap-1"
                >
                  Instagram
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={fbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 px-3 rounded-full glass-card text-center text-[11px] font-bold text-[#003F2F] hover:text-[#1877F2] flex items-center justify-center gap-1"
                >
                  Facebook
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-9 rounded-full glass-card text-[#003F2F] flex items-center justify-center"
                  title="Site Officiel"
                >
                  <Globe className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="pt-4 space-y-1 text-center text-[11px] text-[#66706B]">
              <div>Click’airouan · Expérience Table Interactive</div>
              <div>
                Développé par{' '}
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
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  onSelectTable: (num: string) => void;
  onSelectMode: (mode: 'table' | 'counter') => void;
  onClose: () => void;
}

export const TablePickerModal: React.FC<TablePickerModalProps> = ({
  open,
  store,
  tableNumber,
  serviceMode,
  onSelectTable,
  onSelectMode,
  onClose,
}) => {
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
                  Service Sur Place
                </span>
                <h3 className="font-serif-receipt text-3xl text-[#003F2F]">
                  Choisissez votre table
                </h3>
              </div>
              <BouncyButton
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#003F2F]/8 text-[#003F2F] flex items-center justify-center"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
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
                Service à table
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
                Retrait Comptoir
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

