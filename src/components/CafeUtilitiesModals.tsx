import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  QrCode,
  Sparkles,
  Wifi,
  X,
} from 'lucide-react';
import type { AppLang, StoreConfig, WaiterCall } from '../types';
import { BouncyButton, SPRING_BOUNCY, SPRING_SMOOTH } from './Bouncy';
import { createWaiterCall, fetchPendingWaiterCall, WaiterPendingError } from '../services/menuApi';
import { useT } from '../i18n';

interface WifiModalProps {
  open: boolean;
  store: StoreConfig;
  lang?: AppLang;
  onClose: () => void;
}

export const WifiModal: React.FC<WifiModalProps> = ({ open, store, lang = 'fr', onClose }) => {
  const t = useT(lang);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const ssid = store.wifiSsid || "Click'airouan_Guest";
  const password = store.wifiPassword || 'Kairouan2025';

  useEffect(() => {
    if (!open) {
      setRevealed(false);
      setCopied(false);
      return;
    }
    const wifiPayload = `WIFI:T:WPA;S:${ssid.replace(/([\\;,:"])/g, '\\$1')};P:${password.replace(
      /([\\;,:"])/g,
      '\\$1'
    )};;`;
    QRCode.toDataURL(wifiPayload, {
      margin: 1,
      width: 240,
      color: { dark: '#003F2F', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, ssid, password]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setRevealed(true);
    }
  };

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

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <motion.div
                  animate={{ scale: revealed ? [1, 1.12, 1] : 1 }}
                  transition={SPRING_BOUNCY}
                  className="w-12 h-12 rounded-2xl bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-lg shadow-[#003F2F]/20 relative"
                >
                  <Wifi className="w-6 h-6" />
                  <span className="absolute -top-1 -end-1 w-3 h-3 rounded-full bg-[#61CE70] border-2 border-white animate-pulse" />
                </motion.div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#BC7E34]">
                    {t.wifiTitle}
                  </span>
                  <h3 className="font-serif-receipt text-3xl text-[#003F2F] leading-none mt-0.5">
                    {ssid}
                  </h3>
                </div>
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

            <div className="glass-card rounded-[24px] p-4 space-y-3 border border-[#003F2F]/10 relative overflow-hidden">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                <span>{t.wifiPasswordLabel}</span>
                <span className="inline-flex items-center gap-1 text-[#003F2F]">
                  <Sparkles className="w-3 h-3 text-[#BC7E34]" />
                  {t.wifiNetworkLabel}
                </span>
              </div>

              <div className="relative rounded-2xl bg-[#003F2F]/[0.05] px-4 py-3.5 flex items-center justify-between gap-2 overflow-hidden">
                <motion.span
                  dir="ltr"
                  animate={{
                    filter: revealed ? 'blur(0px)' : 'blur(10px)',
                    scale: revealed ? [0.95, 1.04, 1] : 0.98,
                    opacity: revealed ? 1 : 0.65,
                  }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="font-mono-receipt text-lg sm:text-xl font-bold tracking-wider text-[#003F2F] select-all"
                >
                  {password}
                </motion.span>

                <BouncyButton
                  onClick={() => setRevealed((r) => !r)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-xs transition-colors shrink-0 whitespace-nowrap ${
                    revealed
                      ? 'bg-[#003F2F] text-[#DFAF71]'
                      : 'bg-white text-[#003F2F] border border-[#003F2F]/10'
                  }`}
                >
                  {revealed ? <EyeOff className="w-3 h-3 shrink-0" /> : <Eye className="w-3 h-3 shrink-0" />}
                  {revealed ? t.wifiHideBtn : t.wifiRevealBtn}
                </BouncyButton>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <BouncyButton
                  onClick={() => setRevealed(true)}
                  className="py-2.5 px-3 rounded-2xl bg-[#DFAF71]/25 text-[#003F2F] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  {t.wifiRevealBtn}
                </BouncyButton>
                <BouncyButton
                  onClick={handleCopy}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors ${
                    copied ? 'bg-[#61CE70] text-[#003F2F]' : 'bg-[#003F2F] text-white'
                  }`}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? t.wifiCopiedBtn : t.wifiCopyBtn}
                </BouncyButton>
              </div>
            </div>

            {qrDataUrl && (
              <div className="glass-card rounded-[24px] p-4 flex items-center gap-4 border border-[#003F2F]/8">
                <motion.div
                  onClick={() => setRevealed(true)}
                  animate={{
                    filter: revealed ? 'blur(0px)' : 'blur(6px)',
                    scale: revealed ? 1 : 0.96,
                  }}
                  transition={{ duration: 0.45 }}
                  className="w-24 h-24 rounded-2xl bg-white p-1.5 shadow-md shrink-0 cursor-pointer border border-[#003F2F]/10"
                >
                  <img src={qrDataUrl} alt="QR Code Wi-Fi" className="w-full h-full object-contain" />
                </motion.div>
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#003F2F]">
                    <QrCode className="w-4 h-4 text-[#BC7E34]" />
                    {t.wifiTitle}
                  </div>
                  <p className="text-[11px] text-[#66706B] leading-relaxed">{t.wifiSubtitle}</p>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface WaiterCallModalProps {
  open: boolean;
  store: StoreConfig;
  lang?: AppLang;
  tableNumber: string;
  onChangeTable: (table: string) => void;
  onClose: () => void;
  onCalledSuccess?: (reason: string) => void;
}

export const WaiterCallModal: React.FC<WaiterCallModalProps> = ({
  open,
  store,
  lang = 'fr',
  tableNumber,
  onChangeTable,
  onClose,
  onCalledSuccess,
}) => {
  const t = useT(lang);
  const reasons = [
    t.waiterReasonHelp,
    t.waiterReasonBill,
    t.waiterReasonWater,
    t.waiterReasonClean,
  ];
  const [selectedReason, setSelectedReason] = useState(reasons[0]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [activePendingCall, setActivePendingCall] = useState<WaiterCall | null>(null);

  useEffect(() => {
    setSelectedReason(reasons[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const tableCount = store.tableCount || 20;

  useEffect(() => {
    if (!open) {
      setSent(false);
      setNote('');
      setActivePendingCall(null);
      return;
    }
    let cancelled = false;
    const syncPending = async () => {
      const res = await fetchPendingWaiterCall(tableNumber);
      if (!cancelled) {
        setActivePendingCall(res.hasPending ? res.activeCall : null);
      }
    };
    void syncPending();
    const iv = setInterval(syncPending, 2500);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [open, tableNumber]);

  const handleCall = async () => {
    if (sending || activePendingCall) return;
    setSending(true);
    try {
      const created = await createWaiterCall({
        tableNumber,
        reason: selectedReason,
        note: note.trim() || undefined,
      });
      setActivePendingCall(created);
      setSent(true);
      onCalledSuccess?.(selectedReason);
      setTimeout(() => {
        onClose();
      }, 1700);
    } catch (err) {
      if (err instanceof WaiterPendingError) {
        setActivePendingCall(
          err.activeCall || {
            id: `wc_pending_${tableNumber}`,
            tableNumber,
            reason: selectedReason,
            status: 'pending',
            createdAt: new Date().toISOString(),
          }
        );
      }
    } finally {
      setSending(false);
    }
  };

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

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <motion.div
                  animate={sent ? { rotate: [0, -15, 15, -10, 10, 0] } : {}}
                  transition={{ duration: 0.6 }}
                  className="w-12 h-12 rounded-2xl bg-[#6A1413] text-[#DFAF71] flex items-center justify-center shadow-lg shadow-[#6A1413]/25"
                >
                  <BellRing className="w-6 h-6" />
                </motion.div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#BC7E34]">
                    {t.tableService} · {t.table} {tableNumber}
                  </span>
                  <h3 className="font-serif-receipt text-3xl text-[#003F2F] leading-none mt-0.5">
                    {t.waiterTitle}
                  </h3>
                </div>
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

            {sent ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING_BOUNCY}
                className="glass-card rounded-[26px] p-6 text-center space-y-3"
              >
                <div className="w-14 h-14 mx-auto rounded-full bg-[#61CE70]/25 text-[#003F2F] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-[#003F2F]" />
                </div>
                <h4 className="font-serif-receipt text-3xl text-[#003F2F]">{t.waiterSentTitle}</h4>
                <p className="text-xs text-[#66706B]">
                  {t.waiterSentDesc} ·{' '}
                  <strong className="text-[#003F2F]">
                    {t.table} {tableNumber}
                  </strong>{' '}
                  ({selectedReason})
                </p>
              </motion.div>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                    {t.table}
                  </label>
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {Array.from({ length: Math.min(20, tableCount) }, (_, idx) => {
                      const num = String(idx + 1).padStart(2, '0');
                      const active = tableNumber === num;
                      return (
                        <BouncyButton
                          key={num}
                          onClick={() => onChangeTable(num)}
                          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                            active
                              ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                              : 'bg-white text-[#003F2F] border border-[#003F2F]/10'
                          }`}
                        >
                          T·{num}
                        </BouncyButton>
                      );
                    })}
                  </div>
                </div>

                {activePendingCall ? (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={SPRING_SMOOTH}
                    className="rounded-[24px] bg-[#DFAF71]/16 border border-[#BC7E34]/35 p-5 text-center space-y-3"
                  >
                    <div className="w-12 h-12 mx-auto rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-md">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#003F2F]/10 text-[#003F2F] text-[10px] font-extrabold uppercase tracking-wider">
                        {t.waiterWaitingBadge}
                      </span>
                      <h4 className="font-serif-receipt text-2xl text-[#003F2F] pt-1">
                        {t.waiterAlreadyPendingTitle} · {t.table} {tableNumber}
                      </h4>
                      <p className="text-xs text-[#66706B] leading-relaxed">
                        {t.waiterAlreadyPendingDesc}
                      </p>
                    </div>
                    <div className="text-[11px] font-bold text-[#6A1413] bg-white/80 rounded-full px-3 py-1.5 inline-block border border-[#6A1413]/15">
                      {activePendingCall.reason}
                    </div>
                  </motion.div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#66706B]">
                        {t.waiterSubtitle}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {reasons.map((reason) => {
                          const active = selectedReason === reason;
                          return (
                            <BouncyButton
                              key={reason}
                              onClick={() => setSelectedReason(reason)}
                              className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                                active
                                  ? 'bg-[#003F2F] text-white shadow-md shadow-[#003F2F]/20'
                                  : 'bg-white/90 text-[#003F2F] border border-[#003F2F]/10'
                              }`}
                            >
                              {reason}
                            </BouncyButton>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={t.waiterNotePlaceholder}
                        className="w-full rounded-2xl bg-white/90 border border-[#003F2F]/22 px-4 py-3 text-sm text-[#003F2F] placeholder:text-[#66706B]/60 focus:outline-none focus:border-[#003F2F]/60"
                      />
                    </div>

                    <BouncyButton
                      onClick={handleCall}
                      disabled={sending}
                      className="w-full py-4 rounded-full bg-[#6A1413] text-white font-bold text-sm shadow-xl shadow-[#6A1413]/25 flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <BellRing className="w-4 h-4 text-[#DFAF71]" />
                      {sending ? t.checkoutSending : `${t.waiterSendBtn} · ${t.table} ${tableNumber}`}
                    </BouncyButton>
                  </>
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
