import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  Coffee,
  MapPin,
  Phone,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { StoreConfig } from '../types';
import { BouncyButton, SPRING_SHEET } from './Bouncy';

interface SideDrawerProps {
  open: boolean;
  store: StoreConfig;
  tableNumber: string;
  serviceMode: 'table' | 'counter';
  onClose: () => void;
  onOpenTablePicker: () => void;
  onOpenAdmin: () => void;
  onGoBrowse: () => void;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  open,
  store,
  tableNumber,
  serviceMode,
  onClose,
  onOpenTablePicker,
  onOpenAdmin,
  onGoBrowse,
}) => {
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
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="w-[86%] max-w-sm h-full bg-[#FAF9F5]/95 backdrop-blur-2xl p-6 flex flex-col justify-between shadow-2xl border-l border-white/70"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <img
                  src={store.logoUrl || '/images/brand/clickairouan-logo-horizontal.png'}
                  alt={store.name}
                  className="h-9 object-contain"
                />
                <BouncyButton
                  onClick={onClose}
                  className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
                >
                  <X className="w-4 h-4" />
                </BouncyButton>
              </div>

              <div className="glass-card rounded-[24px] p-4 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#AD6B42]">
                  Votre position dans le café
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-[#003F2F]">
                    {serviceMode === 'counter' ? 'Au comptoir' : `Table N° ${tableNumber}`}
                  </span>
                  <BouncyButton
                    onClick={() => {
                      onClose();
                      onOpenTablePicker();
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold"
                  >
                    Changer
                  </BouncyButton>
                </div>
              </div>

              <div className="space-y-2.5">
                <BouncyButton
                  onClick={() => {
                    onClose();
                    onGoBrowse();
                  }}
                  className="w-full py-3.5 px-4 rounded-[20px] glass-card text-sm font-bold text-[#003F2F] flex items-center gap-3"
                >
                  <Coffee className="w-4.5 h-4.5 text-[#BC7E34]" />
                  Parcourir toute la carte
                </BouncyButton>

                <BouncyButton
                  onClick={() => {
                    onClose();
                    onOpenAdmin();
                  }}
                  className="w-full py-3.5 px-4 rounded-[20px] bg-[#003F2F] text-[#DFAF71] text-sm font-bold flex items-center justify-between shadow-lg shadow-[#003F2F]/20"
                >
                  <span className="flex items-center gap-3">
                    <ShieldCheck className="w-4.5 h-4.5" />
                    Espace Admin Mobile
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#DFAF71]/20 text-[#DFAF71]">
                    Modifier
                  </span>
                </BouncyButton>
              </div>

              <div className="glass-card rounded-[24px] p-4 space-y-2 text-xs text-[#66706B]">
                <div className="flex items-center gap-2 text-[#003F2F] font-semibold">
                  <Clock className="w-4 h-4 text-[#BC7E34]" />
                  <span>Ouvert : {store.hours}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#BC7E34]" />
                  <span>Tél : {store.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#BC7E34]" />
                  <span>{store.address}</span>
                </div>
              </div>
            </div>

            <div className="text-center text-[11px] text-[#66706B] pt-4 border-t border-[#003F2F]/8">
              {store.name} · Menu Interactif Sur Place
            </div>
          </motion.div>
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
  onSelectTable: (t: string) => void;
  onSelectMode: (m: 'table' | 'counter') => void;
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
  const tables = Array.from({ length: Math.max(1, store.tableCount || 20) }, (_, i) =>
    String(i + 1).padStart(2, '0')
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 glass-overlay flex items-end sm:items-center justify-center sm:p-4"
        >
          <motion.div
            initial={{ y: '100%', scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: '100%', scale: 0.96 }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#FAF9F5]/95 backdrop-blur-2xl rounded-t-[32px] sm:rounded-[32px] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-[#BC7E34]" />
                <h2 className="text-lg font-bold text-[#003F2F]">
                  Choisir votre table
                </h2>
              </div>
              <BouncyButton
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </BouncyButton>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <BouncyButton
                onClick={() => onSelectMode('table')}
                className={`py-2.5 rounded-full text-xs font-bold ${
                  serviceMode === 'table'
                    ? 'bg-[#003F2F] text-[#DFAF71]'
                    : 'glass-card text-[#003F2F]'
                }`}
              >
                À ma table
              </BouncyButton>
              <BouncyButton
                onClick={() => {
                  onSelectMode('counter');
                  onClose();
                }}
                className={`py-2.5 rounded-full text-xs font-bold ${
                  serviceMode === 'counter'
                    ? 'bg-[#003F2F] text-[#DFAF71]'
                    : 'glass-card text-[#003F2F]'
                }`}
              >
                Au comptoir
              </BouncyButton>
            </div>

            {serviceMode === 'table' && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-60 overflow-y-auto py-1">
                {tables.map((t) => {
                  const active = t === tableNumber;
                  return (
                    <BouncyButton
                      key={t}
                      onClick={() => {
                        onSelectTable(t);
                        onClose();
                      }}
                      className={`py-3 rounded-2xl text-sm font-extrabold transition-colors ${
                        active
                          ? 'bg-[#003F2F] text-[#DFAF71] shadow-md'
                          : 'glass-card text-[#003F2F]'
                      }`}
                    >
                      {t}
                    </BouncyButton>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
