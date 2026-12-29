import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import jsQR from 'jsqr';
import {
  Camera,
  Check,
  Gift,
  QrCode,
  RefreshCw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { LoyaltyConfig, LoyaltyMember } from '../types';
import * as api from '../services/menuApi';
import { BouncyButton, SPRING_BOUNCY, SPRING_SHEET } from './Bouncy';

interface LoyaltyQrScannerModalProps {
  open: boolean;
  loyaltyConfig: LoyaltyConfig;
  onClose: () => void;
  onMemberUpdated: (member: LoyaltyMember, unlockedReward: boolean, msg: string) => void;
}

/**
 * Cashier / Barista QR & Card Scanner for Click'airouan Loyalty Pass:
 * - Reads live camera frames via native BarcodeDetector (if present) or jsQR (all iOS/Android/Desktop browsers)
 * - Supports USB barcode wedge & manual card/QR input
 * - Stamps +1 Tampon automatically (with cooldown guard) or previews member before stamping/redeeming
 */
export const LoyaltyQrScannerModal: React.FC<LoyaltyQrScannerModalProps> = ({
  open,
  loyaltyConfig,
  onClose,
  onMemberUpdated,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  const [manualCode, setManualCode] = useState('');
  const [autoStampOnScan, setAutoStampOnScan] = useState(true);
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'unavailable'>('starting');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scannedMember, setScannedMember] = useState<LoyaltyMember | null>(null);
  const [lastResultBadge, setLastResultBadge] = useState<string | null>(null);
  const [unlockedBanner, setUnlockedBanner] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const processScanCode = useCallback(
    async (rawCode: string, explicitAction?: 'lookup' | 'stamp' | 'redeem', extraStamps = 1) => {
      const code = rawCode.trim();
      if (!code || busy) return;
      setBusy(true);
      setErrorMsg(null);
      setUnlockedBanner(false);
      const action = explicitAction || (autoStampOnScan ? 'stamp' : 'lookup');
      try {
        const res = await api.scanLoyaltyCard({
          code,
          action,
          addStamps: action === 'stamp' ? extraStamps : undefined,
          addPoints: action === 'stamp' ? extraStamps * 25 : undefined,
          reason: action === 'stamp' ? 'Tampon scanné en caisse' : undefined,
        });
        setScannedMember(res.member);
        setManualCode(res.member.cardNumber || code);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(res.unlockedReward ? [120, 60, 180] : 110);
          } catch {
            // ignore
          }
        }
        if (action === 'stamp') {
          const msg = res.unlockedReward
            ? `Carte complète ! Récompense débloquée pour ${res.member.name}`
            : `+${extraStamps} tampon ajouté · ${res.member.name}`;
          setLastResultBadge(msg);
          setUnlockedBanner(Boolean(res.unlockedReward));
          onMemberUpdated(res.member, Boolean(res.unlockedReward), msg);
        } else if (action === 'redeem') {
          const msg = `Cadeau validé pour ${res.member.name}`;
          setLastResultBadge(msg);
          onMemberUpdated(res.member, false, msg);
        } else {
          setLastResultBadge(`Carte détectée : ${res.member.name}`);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Carte fidélité introuvable');
      } finally {
        setBusy(false);
      }
    },
    [autoStampOnScan, busy, onMemberUpdated]
  );

  // Camera lifecycle + dual BarcodeDetector/jsQR decoder loop
  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let rafId = 0;

    const startCameraAndScan = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraState('unavailable');
        return;
      }
      setCameraState('starting');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 720 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraState('active');

        type NativeDetector = { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>> };
        const DetectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => NativeDetector })
          .BarcodeDetector;
        const detector = DetectorCtor ? new DetectorCtor({ formats: ['qr_code'] }) : null;
        let lastFrameAt = 0;

        const tick = async (ts: number) => {
          if (cancelled) return;
          if (ts - lastFrameAt >= 180) {
            lastFrameAt = ts;
            const video = videoRef.current;
            if (video && video.readyState >= 2 && video.videoWidth > 0) {
              let detected: string | null = null;
              if (detector) {
                try {
                  const codes = await detector.detect(video);
                  if (codes?.[0]?.rawValue) detected = codes[0].rawValue;
                } catch {
                  // fallback to jsQR below
                }
              }
              if (!detected) {
                const canvas = canvasRef.current;
                if (canvas) {
                  const w = Math.min(480, video.videoWidth);
                  const h = Math.round((video.videoHeight / video.videoWidth) * w);
                  if (canvas.width !== w || canvas.height !== h) {
                    canvas.width = w;
                    canvas.height = h;
                  }
                  const ctx = canvas.getContext('2d', { willReadFrequently: true });
                  if (ctx) {
                    ctx.drawImage(video, 0, 0, w, h);
                    const img = ctx.getImageData(0, 0, w, h);
                    const qr = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
                    if (qr?.data) detected = qr.data;
                  }
                }
              }

              if (detected && !cancelled) {
                const now = Date.now();
                const isRepeat =
                  lastScannedRef.current.code === detected &&
                  now - lastScannedRef.current.at < 2600;
                if (!isRepeat) {
                  lastScannedRef.current = { code: detected, at: now };
                  void processScanCode(detected);
                }
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) setCameraState('unavailable');
      }
    };

    void startCameraAndScan();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [open, stopCamera, processScanCode]);

  const stampsRequired = loyaltyConfig.stampsRequired || 10;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.16 } }}
          onClick={onClose}
          className="fixed inset-0 z-[90] glass-overlay flex items-end sm:items-center justify-center sm:p-4"
        >
          <motion.div
            initial={{ y: '100%', scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: '100%', scale: 0.96, transition: { duration: 0.16 } }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            data-testid="loyalty-scanner-modal"
            className="w-full max-w-md rounded-t-[32px] sm:rounded-[32px] bg-[#FAF9F5] border border-[#003F2F]/15 shadow-2xl p-5 space-y-4 max-h-[92dvh] overflow-y-auto no-scrollbar"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-[#003F2F] truncate">
                    Scanner Carte Fidélité
                  </h3>
                  <p className="text-[11px] text-[#66706B] truncate">
                    Caméra QR, douchette USB ou N° carte client
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.06 }}
                whileTap={{ scale: 0.9, rotate: 90 }}
                transition={SPRING_BOUNCY}
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#003F2F]/8 text-[#003F2F] flex items-center justify-center shrink-0 hover:bg-[#003F2F]/14 transition-colors"
                aria-label="Fermer scanner"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

            {/* Mode Selector: Instant +1 Stamp vs Preview */}
            <div className="grid grid-cols-2 gap-1.5 bg-[#003F2F]/7 p-1 rounded-full relative">
              {[
                { key: 'auto', active: autoStampOnScan, label: 'Tampon auto (+1)', value: true },
                { key: 'preview', active: !autoStampOnScan, label: 'Aperçu fiche seul', value: false },
              ].map((tab) => (
                <motion.button
                  key={tab.key}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setAutoStampOnScan(tab.value)}
                  className={`relative py-2 px-3 rounded-full text-[11px] font-bold transition-colors z-10 ${
                    tab.active ? 'text-[#DFAF71]' : 'text-[#66706B] hover:text-[#003F2F]'
                  }`}
                >
                  {tab.active && (
                    <motion.span
                      layoutId="scannerModePill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-[#003F2F] shadow-xs -z-10"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </motion.button>
              ))}
            </div>

            {/* Camera Viewfinder */}
            <motion.div
              key={autoStampOnScan ? 'mode-auto' : 'mode-preview'}
              initial={{ opacity: 0.84, filter: 'blur(4px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.2 }}
              className="relative rounded-[24px] overflow-hidden bg-[#0E1814] aspect-[4/3] flex items-center justify-center border border-[#003F2F]/20"
            >
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover transition-opacity duration-300 ${
                  cameraState === 'active' ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraState === 'active' && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-44 h-44 rounded-3xl border-2 border-[#DFAF71] shadow-[0_0_0_9999px_rgba(0,0,0,0.34)] relative">
                    <motion.div
                      animate={{ y: [6, 162, 6] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="h-0.5 mx-2 rounded-full bg-gradient-to-r from-transparent via-[#DFAF71] to-transparent"
                    />
                  </div>
                </div>
              )}

              {cameraState !== 'active' && (
                <div className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center space-y-2 text-white/80">
                  <Camera className="w-8 h-8 text-[#DFAF71]" />
                  <p className="text-xs font-bold">
                    {cameraState === 'starting'
                      ? 'Ouverture de la caméra...'
                      : 'Caméra indisponible — utilisez la saisie ou douchette ci-dessous'}
                  </p>
                </div>
              )}
            </motion.div>

            {/* Manual / Hardware Barcode Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void processScanCode(manualCode);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Code QR (CLICKAIROUAN:...) ou N° carte..."
                className="flex-1 min-w-0 h-11 px-4 rounded-full glass-panel border border-[#003F2F]/22 text-xs text-[#003F2F] font-mono-receipt focus:outline-none focus:border-[#003F2F]"
              />
              <BouncyButton
                type="submit"
                disabled={busy || !manualCode.trim()}
                className="h-11 px-4 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-extrabold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                {busy ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{autoStampOnScan ? 'Tamponner' : 'Vérifier'}</span>
              </BouncyButton>
            </form>

            {errorMsg && (
              <div className="rounded-2xl bg-[#6A1413]/12 border border-[#6A1413]/25 px-3.5 py-2.5 text-xs font-bold text-[#6A1413]">
                {errorMsg}
              </div>
            )}

            {/* Scanned Member Live Summary + Stamp / Gift Actions */}
            {scannedMember && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={SPRING_BOUNCY}
                data-testid="scanned-member-result"
                className={`rounded-[24px] p-4 border space-y-3 ${
                  unlockedBanner
                    ? 'bg-[#61CE70]/18 border-[#61CE70]'
                    : 'bg-white border-[#003F2F]/15 shadow-sm'
                }`}
              >
                {lastResultBadge && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#003F2F] text-[#DFAF71] text-[11px] font-extrabold">
                    <Sparkles className="w-3 h-3" />
                    <span>{lastResultBadge}</span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#003F2F]">
                      <UserCheck className="w-4 h-4 text-[#61CE70] shrink-0" />
                      <span className="truncate">{scannedMember.name}</span>
                    </div>
                    <p className="text-[11px] text-[#66706B] truncate">{scannedMember.email}</p>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#003F2F]/8 text-[#003F2F] text-[10px] font-mono-receipt font-bold">
                      {scannedMember.cardNumber}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-extrabold text-[#003F2F]">
                      {scannedMember.stamps}/{stampsRequired}
                    </div>
                    <div className="text-[11px] font-bold text-[#BC7E34]">
                      {scannedMember.points} pts · {scannedMember.freeRewardsAvailable || 0} cadeaux
                    </div>
                  </div>
                </div>

                {/* Progress dots */}
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: stampsRequired }, (_, idx) => {
                    const filled = idx < (scannedMember.stamps || 0);
                    return (
                      <div
                        key={idx}
                        className={`flex-1 h-2 rounded-full transition-colors ${
                          filled ? 'bg-[#003F2F]' : 'bg-[#003F2F]/12'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <BouncyButton
                    type="button"
                    disabled={busy}
                    onClick={() => void processScanCode(scannedMember.id, 'stamp', 1)}
                    className="flex-1 py-2.5 px-3 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-extrabold"
                  >
                    +1 Tampon (+25 pts)
                  </BouncyButton>
                  {(scannedMember.freeRewardsAvailable || 0) > 0 && (
                    <BouncyButton
                      type="button"
                      disabled={busy}
                      onClick={() => void processScanCode(scannedMember.id, 'redeem')}
                      className="py-2.5 px-3.5 rounded-full bg-[#61CE70] text-[#003F2F] text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Valider cadeau</span>
                    </BouncyButton>
                  )}
                </div>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
