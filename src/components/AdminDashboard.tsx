import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  BellRing,
  Cake,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FolderKanban,
  Gift,
  GripVertical,
  ImagePlus,
  KeyRound,
  Layers,
  Lock,
  MapPin,
  MoreVertical,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
  ZoomIn,
} from 'lucide-react';
import QRCode from 'qrcode';
import type {
  Category,
  ItemVariant,
  LoyaltyConfig,
  LoyaltyMember,
  LoyaltyNotification,
  MenuItem,
  OrderRecord,
  StoreConfig,
  WaiterCall,
  WeeklyDayHour,
} from '../types';
import {
  BackButton,
  BouncyBottomSheet,
  BouncyButton,
  BouncyZoomLightbox,
  RollingNumber,
  SPRING_BOUNCY,
  SPRING_SMOOTH,
  formatDT,
  prettifyCategoryName,
  useBodyScrollLock,
} from './Bouncy';
import { AdminSkeleton, ShimmerImage } from './Skeletons';
import { LoyaltyQrScannerModal } from './LoyaltyQrScannerModal';
import { isAndroidDevice } from '../utils/haptics';
import * as api from '../services/menuApi';

interface AdminDashboardProps {
  store: StoreConfig;
  categories: Category[];
  items: MenuItem[];
  onRefreshMenu: () => Promise<void>;
  onUpdateStoreLocal: (s: StoreConfig) => void;
}

type AdminTab = 'items' | 'categories' | 'orders' | 'loyalty' | 'settings';
type ItemSortMode = 'manual' | 'created-desc' | 'edited-desc' | 'name-asc' | 'price-asc';
type SettingSectionId = 'identity' | 'hours' | 'wifi' | 'receipt' | 'security' | 'qr';

const DEFAULT_WEEKLY_HOURS: WeeklyDayHour[] = [
  { key: 'mon', open: '08h00', close: '23h00', closed: false },
  { key: 'tue', open: '08h00', close: '23h00', closed: false },
  { key: 'wed', open: '08h00', close: '23h00', closed: false },
  { key: 'thu', open: '08h00', close: '23h00', closed: false },
  { key: 'fri', open: '08h00', close: '23h00', closed: false },
  { key: 'sat', open: '08h00', close: '23h00', closed: false },
  { key: 'sun', open: '08h00', close: '23h00', closed: false },
];

const DAY_LABELS_FR: Record<WeeklyDayHour['key'], string> = {
  mon: 'Lun',
  tue: 'Mar',
  wed: 'Mer',
  thu: 'Jeu',
  fri: 'Ven',
  sat: 'Sam',
  sun: 'Dim',
};

function onlyDigits(raw: string): string {
  return raw.replace(/\D+/g, '');
}

function onlyDecimal(raw: string, allowNegative = false): string {
  let clean = raw.replace(',', '.').replace(allowNegative ? /[^\d.-]/g : /[^\d.]/g, '');
  if (allowNegative && clean.includes('-')) {
    const neg = clean.startsWith('-') ? '-' : '';
    clean = neg + clean.replace(/-/g, '');
  }
  const dotIdx = clean.indexOf('.');
  if (dotIdx !== -1) {
    clean = clean.slice(0, dotIdx + 1) + clean.slice(dotIdx + 1).replace(/\./g, '');
  }
  return clean;
}

function toHtmlTime(val?: string, fallback = '08:00'): string {
  const m = String(val || '').match(/(\d{1,2})[h:](\d{2})/i);
  if (!m) return fallback;
  const hh = Math.min(23, Math.max(0, Number(m[1]))).toString().padStart(2, '0');
  const mm = Math.min(59, Math.max(0, Number(m[2]))).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

function fromHtmlTime(htmlTime: string): string {
  const m = String(htmlTime || '').match(/^(\d{2}):(\d{2})$/);
  return m ? `${m[1]}h${m[2]}` : htmlTime;
}

interface AdminSelectOption {
  value: string;
  label: string;
  hint?: string;
}

const AdminSelect: React.FC<{
  value: string;
  options: AdminSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}> = ({ value, options, onChange, placeholder = 'Choisir...', ariaLabel }) => {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <div className="relative w-full min-w-0">
      <BouncyButton
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="w-full px-4 py-2.5 rounded-[22px] glass-panel bg-white/85 border border-[#003F2F]/20 hover:border-[#003F2F]/45 flex items-center justify-between gap-2 text-start shadow-xs"
      >
        <span className="text-xs sm:text-sm font-semibold text-[#003F2F] truncate">
          {selected ? selected.label : placeholder}
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={SPRING_BOUNCY}
          className="inline-flex items-center justify-center text-[#003F2F] shrink-0"
        >
          <ChevronDown className="w-4 h-4" />
        </motion.span>
      </BouncyButton>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, height: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, height: 'auto', filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -6, height: 0, filter: 'blur(4px)' }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-1.5 rounded-[24px] bg-[#FAF9F5] border border-[#003F2F]/16 shadow-xl overflow-hidden"
          >
            <div className="p-1.5 max-h-52 overflow-y-auto space-y-1 no-scrollbar">
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <BouncyButton
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 rounded-[18px] text-xs font-bold flex items-center justify-between gap-2 text-start transition-colors ${
                      isSelected
                        ? 'bg-[#003F2F] text-[#DFAF71] shadow-xs'
                        : 'text-[#003F2F] hover:bg-[#003F2F]/7'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.hint && (
                        <div className={`text-[10px] truncate ${isSelected ? 'text-white/75' : 'text-[#66706B]'}`}>
                          {opt.hint}
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={SPRING_BOUNCY}
                        className="shrink-0"
                      >
                        <Check className="w-3.5 h-3.5 text-white" />
                      </motion.span>
                    )}
                  </BouncyButton>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

function getTimestampScore(val?: string, fallbackId?: string): number {
  if (val) {
    const ms = new Date(val).getTime();
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  if (fallbackId) {
    const m = fallbackId.match(/(\d{10,13})/);
    if (m) return Number(m[1]);
  }
  return 0;
}

function createSharedAudioCtx(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    return AudioCtx ? new AudioCtx() : null;
  } catch {
    return null;
  }
}

function createSonarAudioElement(): HTMLAudioElement | null {
  try {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    const sampleRate = 22050;
    const totalSamples = Math.floor(sampleRate * 0.78);
    const buf = new ArrayBuffer(44 + totalSamples * 2);
    const view = new DataView(buf);
    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + totalSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, totalSamples * 2, true);

    const tones = [
      { freq: 987.77, start: 0, dur: 0.22 },
      { freq: 1318.51, start: 0.14, dur: 0.30 },
      { freq: 1567.98, start: 0.32, dur: 0.24 },
      { freq: 1318.51, start: 0.52, dur: 0.24 },
    ];
    for (let i = 0; i < totalSamples; i += 1) {
      const t = i / sampleRate;
      let sample = 0;
      for (const tone of tones) {
        const dt = t - tone.start;
        if (dt >= 0 && dt <= tone.dur) {
          const env = Math.min(1, dt / 0.012) * Math.exp((-dt * 4.5) / tone.dur);
          sample +=
            (Math.sin(2 * Math.PI * tone.freq * dt) +
              0.25 * Math.sin(4 * Math.PI * tone.freq * dt)) *
            env *
            0.72;
        }
      }
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
    }
    const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    const audio = new Audio(url);
    audio.setAttribute('playsinline', 'true');
    audio.preload = 'auto';
    audio.volume = 1;
    return audio;
  } catch {
    return null;
  }
}

async function triggerSonarPulse(
  ctx: AudioContext | null,
  audioEl: HTMLAudioElement | null = null
): Promise<boolean> {
  let ctxPlayed = false;
  let elPlayed = false;

  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running') {
        const now = ctx.currentTime;
        const tones = [
          { freq: 987.77, delay: 0, dur: 0.22 },
          { freq: 1318.51, delay: 0.14, dur: 0.30 },
          { freq: 1567.98, delay: 0.32, dur: 0.24 },
          { freq: 1318.51, delay: 0.52, dur: 0.24 },
        ];
        tones.forEach(({ freq, delay, dur }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + delay);
          gain.gain.setValueAtTime(0.0001, now + delay);
          gain.gain.exponentialRampToValueAtTime(0.55, now + delay + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + delay);
          osc.stop(now + delay + dur + 0.02);
        });
        ctxPlayed = true;
      }
    } catch {
      // fall through
    }
  }

  // Always drive HTMLAudioElement cleanly too for iOS/Android media session resilience
  if (audioEl) {
    try {
      audioEl.muted = false;
      audioEl.volume = 1;
      audioEl.currentTime = 0;
      await audioEl.play();
      elPlayed = true;
    } catch {
      // blocked until direct tap gesture
    }
  }

  return ctxPlayed || elPlayed;
}

const RowSelectCheckbox: React.FC<{
  checked: boolean;
  onToggle: () => void;
  label: string;
}> = ({ checked, onToggle, label }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={`Sélectionner ${label}`}
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-90 ${
      checked
        ? 'bg-[#003F2F] border-[#003F2F] text-white shadow-xs'
        : 'bg-white/90 border-[#003F2F]/25 text-transparent hover:border-[#003F2F]/50'
    }`}
  >
    <Check className="w-3.5 h-3.5 stroke-[3]" />
  </button>
);

const BulkSelectionBar: React.FC<{
  totalCount: number;
  selectedCount: number;
  allSelected: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  onDeleteSelected: () => void;
  statusActions?: Array<{
    label: string;
    tone?: 'default' | 'served';
    onClick: () => void;
  }>;
  entityPlural: string;
  testId?: string;
}> = ({
  totalCount,
  selectedCount,
  allSelected,
  onToggleAll,
  onClear,
  onDeleteSelected,
  statusActions,
  entityPlural,
  testId,
}) => {
  if (totalCount === 0) return null;
  const hasStatusActions = Boolean(statusActions && statusActions.length > 0);
  return (
    <AnimatePresence initial={false}>
      {selectedCount > 0 && (
        <motion.div
          key={testId || 'bulk-bar'}
          data-testid={testId}
          initial={{ opacity: 0, height: 0, scale: 0.96, filter: 'blur(6px)' }}
          animate={{ opacity: 1, height: 'auto', scale: 1, filter: 'blur(0px)' }}
          exit={{
            opacity: 0,
            height: 0,
            scale: 0.96,
            filter: 'blur(6px)',
            transition: { duration: 0.16 },
          }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <div
            className={`glass-card ${
              hasStatusActions ? 'rounded-[24px] p-3' : 'rounded-full px-3.5 py-2'
            } border border-[#003F2F]/14 space-y-2`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={onToggleAll}
                className="flex items-center gap-2.5 text-xs font-bold text-[#003F2F] cursor-pointer py-0.5"
                aria-label={`Tout cocher ${entityPlural}`}
              >
                <span
                  className={`w-5.5 h-5.5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                    allSelected
                      ? 'bg-[#003F2F] border-[#003F2F] text-white'
                      : 'bg-[#003F2F]/80 border-[#003F2F] text-white'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
                <span>
                  {allSelected
                    ? `Tout décocher (${totalCount})`
                    : `Tout cocher (${selectedCount}/${totalCount})`}
                </span>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <BouncyButton
                  type="button"
                  onClick={onClear}
                  aria-label="Annuler la sélection"
                  title="Annuler la sélection"
                  className="w-9 h-9 p-0 rounded-full bg-[#003F2F]/10 text-[#003F2F] hover:bg-[#003F2F]/16 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </BouncyButton>
                <BouncyButton
                  type="button"
                  onClick={onDeleteSelected}
                  aria-label={`Supprimer (${selectedCount})`}
                  title={`Supprimer (${selectedCount})`}
                  className="w-9 h-9 p-0 rounded-full bg-[#6A1413] text-white flex items-center justify-center shadow-sm shrink-0 group"
                >
                  <motion.span
                    initial={{ rotate: -14, scale: 0.8 }}
                    animate={{ rotate: [0, -12, 10, 0], scale: [0.9, 1.15, 1] }}
                    transition={{ duration: 0.36 }}
                    className="inline-flex"
                  >
                    <Trash2 className="w-4 h-4" />
                  </motion.span>
                </BouncyButton>
              </div>
            </div>

            {hasStatusActions && (
              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#003F2F]/10">
                {statusActions!.map((act) => (
                  <BouncyButton
                    key={act.label}
                    type="button"
                    onClick={act.onClick}
                    className={`py-2 px-2.5 rounded-full text-[11px] font-extrabold flex items-center justify-center gap-1 shadow-xs ${
                      act.tone === 'served'
                        ? 'bg-[#003F2F] text-white'
                        : 'bg-[#003F2F]/10 text-[#003F2F] hover:bg-[#003F2F]/16'
                    }`}
                  >
                    <span>{act.label}</span>
                  </BouncyButton>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const AnimatedTrashIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active = false,
  className = 'w-4 h-4',
}) => (
  <motion.span
    animate={
      active
        ? { rotate: [-14, 14, -8, 4, 0], scale: [1, 1.2, 1.05] }
        : { rotate: 0, scale: 1 }
    }
    whileHover={{ rotate: [-10, 12, -6, 0], scale: 1.15 }}
    whileTap={{ scale: 0.82, rotate: -18 }}
    transition={SPRING_BOUNCY}
    className="inline-flex items-center justify-center shrink-0"
  >
    <Trash2 className={className} />
  </motion.span>
);

const SwipeLeftDeleteSurface: React.FC<{
  onSwipeDelete: () => void;
  testId?: string;
  roundedClass?: string;
  surfaceClass?: string;
  children: React.ReactNode;
}> = ({
  onSwipeDelete,
  testId,
  roundedClass = 'rounded-[24px]',
  surfaceClass = '',
  children,
}) => {
  const [swiping, setSwiping] = useState(false);
  const androidPerf = isAndroidDevice();

  return (
    <motion.div
      layout={!androidPerf}
      initial={androidPerf ? { opacity: 0, y: 8 } : { opacity: 0, y: 8, filter: 'blur(5px)' }}
      animate={androidPerf ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={
        androidPerf
          ? { opacity: 0, scale: 0.94, transition: { duration: 0.16 } }
          : { opacity: 0, scale: 0.92, filter: 'blur(8px)', transition: { duration: 0.2 } }
      }
      transition={{ duration: 0.2 }}
      data-testid={testId}
      className={`ck-perf-item relative ${roundedClass} overflow-hidden select-none`}
    >
      <div
        className={`absolute inset-0 bg-[#6A1413] flex items-center justify-end px-6 text-white pointer-events-none transition-opacity duration-150 ${
          swiping ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase">
          <AnimatedTrashIcon active={swiping} className="w-4 h-4 text-[#DFAF71]" />
          <span>Supprimer</span>
        </div>
      </div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -140, right: 0 }}
        dragElastic={{ left: 0.14, right: 0 }}
        dragSnapToOrigin
        onDragStart={() => setSwiping(true)}
        onDragEnd={(_e, info) => {
          setSwiping(false);
          if (info.offset.x <= -74 || info.velocity.x <= -340) {
            onSwipeDelete();
          }
        }}
        style={{ touchAction: 'pan-y' }}
        className={`relative z-10 ${roundedClass} transition-all ${surfaceClass} ${
          swiping ? 'cursor-grabbing shadow-xl' : ''
        }`}
      >
        {children}
      </motion.div>
    </motion.div>
  );
};

interface SortableSwipeArticleRowProps {
  item: MenuItem;
  catName: string;
  currency: string;
  canDragReorder: boolean;
  sortMode: ItemSortMode;
  selected?: boolean;
  onToggleSelect?: () => void;
  isMenuOpen?: boolean;
  isAnyOtherDragging?: boolean;
  onDragStateChange?: (dragging: boolean) => void;
  onToggleAvailable: (item: MenuItem) => void;
  onOpenOptions: (item: MenuItem) => void;
  onCloseMenu?: () => void;
  onToggleBestseller: (item: MenuItem) => void;
  onDuplicate: (item: MenuItem) => void;
  onEdit: (item: MenuItem) => void;
  onRequestDelete: (item: MenuItem) => void;
}

const ArticleSwipeSurface: React.FC<
  Pick<
    SortableSwipeArticleRowProps,
    | 'item'
    | 'catName'
    | 'currency'
    | 'canDragReorder'
    | 'sortMode'
    | 'selected'
    | 'onToggleSelect'
    | 'onToggleAvailable'
    | 'onOpenOptions'
    | 'onEdit'
    | 'onRequestDelete'
  > & {
    onStartVerticalDrag?: (e: React.PointerEvent) => void;
  }
> = ({
  item,
  catName,
  currency,
  canDragReorder,
  sortMode,
  selected = false,
  onToggleSelect,
  onToggleAvailable,
  onOpenOptions,
  onEdit,
  onRequestDelete,
  onStartVerticalDrag,
}) => {
  const [swiping, setSwiping] = useState(false);

  const dateHint = useMemo(() => {
    if (sortMode === 'created-desc' && item.createdAt) {
      return `Créé ${new Date(item.createdAt).toLocaleDateString('fr-FR')}`;
    }
    if (sortMode === 'edited-desc' && item.updatedAt) {
      return `Modifié ${new Date(item.updatedAt).toLocaleDateString('fr-FR')}`;
    }
    return null;
  }, [sortMode, item.createdAt, item.updatedAt]);

  return (
    <div
      data-testid="article-swipe-card"
      className="relative rounded-[24px] overflow-hidden select-none"
    >
      {/* Revealed Delete Layer underneath slide-left gesture */}
      <div
        className={`absolute inset-0 bg-[#6A1413] flex items-center justify-end px-6 text-white pointer-events-none transition-opacity duration-150 ${
          swiping ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase">
          <AnimatedTrashIcon active={swiping} className="w-4 h-4 text-[#DFAF71]" />
          <span>Supprimer</span>
        </div>
      </div>

      {/* Foreground Draggable Card Surface (Slide left to delete) */}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -140, right: 0 }}
        dragElastic={{ left: 0.14, right: 0 }}
        dragSnapToOrigin
        onDragStart={() => setSwiping(true)}
        onDragEnd={(_e, info) => {
          setSwiping(false);
          if (info.offset.x <= -74 || info.velocity.x <= -340) {
            onRequestDelete(item);
          }
        }}
        style={{ touchAction: 'pan-y' }}
        className={`relative z-10 glass-card rounded-[24px] p-3 flex items-center gap-2.5 bg-[#FAF9F5] transition-all ${
          !item.available ? 'opacity-70' : ''
        } ${selected ? 'ring-2 ring-[#003F2F]/60 bg-[#003F2F]/[0.03]' : ''} ${
          swiping ? 'cursor-grabbing shadow-xl' : ''
        }`}
      >
        {onToggleSelect && (
          <RowSelectCheckbox checked={selected} onToggle={onToggleSelect} label={item.name} />
        )}

        {/* Hold-and-Move Reorder Handle (shown when Ordre manuel is active) */}
        {canDragReorder && onStartVerticalDrag && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.9 }}
            transition={SPRING_BOUNCY}
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartVerticalDrag(e);
            }}
            className="w-7 h-12 rounded-xl bg-[#003F2F]/6 hover:bg-[#003F2F]/12 text-[#003F2F]/70 flex items-center justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing"
            title="Maintenir et glisser pour réordonner"
            aria-label={`Déplacer ${item.name}`}
          >
            <GripVertical className="w-4 h-4" />
          </motion.button>
        )}

        <div
          onClick={() => onEdit(item)}
          className="w-14 h-14 rounded-[15px] overflow-hidden bg-[#EFECE4] shrink-0 relative cursor-pointer"
        >
          <ShimmerImage
            src={item.image || null}
            alt={item.name}
            wrapperClassName="w-full h-full"
            className="w-full h-full object-cover pointer-events-none"
            placeholderContent={
              <ImagePlus className="w-4 h-4 text-[#003F2F]/40" />
            }
          />
          {!item.available && (
            <span className="absolute inset-0 bg-black/55 text-white text-[8px] font-bold flex items-center justify-center uppercase">
              Épuisé
            </span>
          )}
        </div>

        <div onClick={() => onEdit(item)} className="flex-1 min-w-0 cursor-pointer">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#003F2F]/8 text-[#003F2F] truncate max-w-[115px]">
              {catName}
            </span>
            <span className="text-xs font-extrabold text-[#BC7E34]">
              {formatDT(item.price, currency)}
            </span>
            {item.isBestseller && (
              <Star className="w-3 h-3 fill-[#BC7E34] text-[#BC7E34] shrink-0" />
            )}
            {dateHint && (
              <span className="text-[10px] font-medium text-[#66706B] flex items-center gap-0.5">
                <Clock className="w-2.5 h-2.5" />
                {dateHint}
              </span>
            )}
          </div>
          <h3 className="text-sm font-bold text-[#003F2F] truncate mt-0.5">{item.name}</h3>
          <p className="text-[11px] text-[#66706B] truncate">
            {item.ingredient || item.description || 'Glisser à gauche pour supprimer'}
          </p>
        </div>

        {/* Compressed Action Controls: 1-tap Visibility Eye + Three Dots Options (Zero clutter) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <BouncyButton
            onClick={() => onToggleAvailable(item)}
            className={`w-9 h-9 rounded-full flex items-center justify-center ${
              item.available
                ? 'bg-[#61CE70]/25 text-[#003F2F]'
                : 'bg-[#6A1413]/15 text-[#6A1413]'
            }`}
            title={item.available ? 'Disponible' : 'Épuisé'}
            aria-label={`Disponibilité ${item.name}`}
          >
            <motion.span
              key={item.available ? 'vis-on' : 'vis-off'}
              initial={{ scale: 0.65, rotate: -15 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={SPRING_BOUNCY}
              className="flex items-center justify-center"
            >
              {item.available ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </motion.span>
          </BouncyButton>

          <BouncyButton
            onClick={() => onOpenOptions(item)}
            className="w-9 h-9 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-sm"
            title="Options"
            aria-label={`Options ${item.name}`}
          >
            <motion.span
              whileTap={{ rotate: 90, scale: 0.85 }}
              transition={SPRING_BOUNCY}
              className="flex items-center justify-center"
            >
              <MoreVertical className="w-4 h-4" />
            </motion.span>
          </BouncyButton>
        </div>
      </motion.div>
    </div>
  );
};

const ArticleOptionsPopover: React.FC<{
  item: MenuItem;
  onClose: () => void;
  onEdit: (item: MenuItem) => void;
  onToggleBestseller: (item: MenuItem) => void;
  onDuplicate: (item: MenuItem) => void;
}> = ({ item, onClose, onEdit, onToggleBestseller, onDuplicate }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.9, y: -6, filter: 'blur(4px)' }}
    animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
    exit={{ opacity: 0, scale: 0.9, y: -6, filter: 'blur(4px)' }}
    transition={SPRING_BOUNCY}
    style={{ transformOrigin: 'top right' }}
    onClick={(e) => e.stopPropagation()}
    data-testid="article-options-sheet"
    className="absolute right-2 top-[calc(100%-6px)] z-[95] w-56 rounded-[24px] bg-[#FAF9F5] border border-[#003F2F]/16 shadow-[0_18px_40px_rgba(0,63,47,0.24)] p-2 space-y-1"
  >
    <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-[#003F2F]/8">
      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BC7E34] truncate">
        {item.name}
      </span>
      <BouncyButton
        type="button"
        onClick={onClose}
        aria-label="Fermer options"
        className="w-6 h-6 rounded-full bg-[#003F2F]/8 text-[#003F2F] flex items-center justify-center shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </BouncyButton>
    </div>

    <BouncyButton
      type="button"
      onClick={() => {
        onClose();
        onEdit(item);
      }}
      className="w-full px-3 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold flex items-center gap-2.5"
    >
      <Pencil className="w-3.5 h-3.5 shrink-0" />
      <span>Modifier</span>
    </BouncyButton>

    <BouncyButton
      type="button"
      onClick={() => {
        onClose();
        onToggleBestseller(item);
      }}
      className={`w-full px-3 py-2 rounded-full text-xs font-bold flex items-center gap-2.5 ${
        item.isBestseller
          ? 'bg-[#BC7E34] text-white'
          : 'text-[#003F2F] hover:bg-[#003F2F]/8'
      }`}
    >
      <Star
        className={`w-3.5 h-3.5 shrink-0 ${
          item.isBestseller ? 'fill-white' : 'text-[#BC7E34]'
        }`}
      />
      <span>{item.isBestseller ? 'Retirer Best-seller' : 'Best-seller'}</span>
    </BouncyButton>

    <BouncyButton
      type="button"
      onClick={() => {
        onClose();
        onDuplicate(item);
      }}
      className="w-full px-3 py-2 rounded-full text-[#003F2F] hover:bg-[#003F2F]/8 text-xs font-bold flex items-center gap-2.5"
    >
      <Copy className="w-3.5 h-3.5 text-[#003F2F]/70 shrink-0" />
      <span>Dupliquer</span>
    </BouncyButton>
  </motion.div>
);

const ArticlePopoverRow: React.FC<SortableSwipeArticleRowProps> = (props) => {
  const androidPerf = isAndroidDevice();
  return (
    <motion.div
      layout={!androidPerf}
      initial={androidPerf ? { opacity: 0, y: 8 } : { opacity: 0, y: 8, filter: 'blur(5px)' }}
      animate={androidPerf ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={
        androidPerf
          ? { opacity: 0, scale: 0.94, transition: { duration: 0.16 } }
          : { opacity: 0, scale: 0.92, filter: 'blur(8px)', transition: { duration: 0.2 } }
      }
      className="ck-perf-item relative"
      style={{ zIndex: props.isMenuOpen ? 85 : 1 }}
    >
      <ArticleSwipeSurface {...props} />
      <AnimatePresence>
        {props.isMenuOpen && props.onCloseMenu && (
          <ArticleOptionsPopover
            item={props.item}
            onClose={props.onCloseMenu}
            onEdit={props.onEdit}
            onToggleBestseller={props.onToggleBestseller}
            onDuplicate={props.onDuplicate}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const SortableArticleRow: React.FC<SortableSwipeArticleRowProps> = (props) => {
  const dragControls = useDragControls();
  const [isDragging, setIsDragging] = useState(false);
  const androidPerf = isAndroidDevice();
  const dimmedByDrag = !isDragging && Boolean(props.isAnyOtherDragging);

  return (
    <Reorder.Item
      value={props.item}
      id={props.item.id}
      dragListener={false}
      dragControls={dragControls}
      onDragStart={() => {
        setIsDragging(true);
        props.onDragStateChange?.(true);
      }}
      onDragEnd={() => {
        setIsDragging(false);
        props.onDragStateChange?.(false);
      }}
      whileDrag={{ scale: 1.03, boxShadow: '0 24px 48px rgba(0,63,47,0.28)' }}
      exit={
        androidPerf
          ? { opacity: 0, scale: 0.94, transition: { duration: 0.16 } }
          : { opacity: 0, scale: 0.92, filter: 'blur(8px)', transition: { duration: 0.2 } }
      }
      style={{
        position: 'relative',
        zIndex: isDragging ? 95 : props.isMenuOpen ? 85 : 1,
      }}
      className="ck-perf-item list-none"
    >
      <motion.div
        animate={
          dimmedByDrag
            ? androidPerf
              ? { opacity: 0.56 }
              : { filter: 'blur(2.5px)', opacity: 0.56 }
            : { opacity: 1 }
        }
        transition={{ duration: 0.16 }}
      >
        <ArticleSwipeSurface
          {...props}
          onStartVerticalDrag={(e) => dragControls.start(e)}
        />
      </motion.div>

      <AnimatePresence>
        {props.isMenuOpen && props.onCloseMenu && (
          <ArticleOptionsPopover
            item={props.item}
            onClose={props.onCloseMenu}
            onEdit={props.onEdit}
            onToggleBestseller={props.onToggleBestseller}
            onDuplicate={props.onDuplicate}
          />
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
};

const SortableCategoryRow: React.FC<{
  cat: Category;
  count: number;
  selected?: boolean;
  onToggleSelect?: () => void;
  isMenuOpen?: boolean;
  isAnyOtherDragging?: boolean;
  onDragStateChange?: (dragging: boolean) => void;
  onToggleVisible: (c: Category) => void;
  onOpenOptions: (c: Category) => void;
  onCloseMenu?: () => void;
  onMoveCategory: (c: Category, dir: -1 | 1) => void;
  onDeleteCategory: (c: Category) => void;
  onEdit: (c: Category) => void;
}> = ({
  cat,
  count,
  selected = false,
  onToggleSelect,
  isMenuOpen,
  isAnyOtherDragging,
  onDragStateChange,
  onToggleVisible,
  onOpenOptions,
  onCloseMenu,
  onMoveCategory,
  onDeleteCategory,
  onEdit,
}) => {
  const dragControls = useDragControls();
  const [isDragging, setIsDragging] = useState(false);
  const androidPerf = isAndroidDevice();
  const dimmedByDrag = !isDragging && Boolean(isAnyOtherDragging);

  return (
    <Reorder.Item
      value={cat}
      id={cat.id}
      dragListener={false}
      dragControls={dragControls}
      onDragStart={() => {
        setIsDragging(true);
        onDragStateChange?.(true);
      }}
      onDragEnd={() => {
        setIsDragging(false);
        onDragStateChange?.(false);
      }}
      whileDrag={{ scale: 1.03, boxShadow: '0 24px 48px rgba(0,63,47,0.28)' }}
      exit={
        androidPerf
          ? { opacity: 0, scale: 0.94, transition: { duration: 0.16 } }
          : { opacity: 0, scale: 0.92, filter: 'blur(8px)', transition: { duration: 0.2 } }
      }
      style={{ position: 'relative', zIndex: isDragging ? 95 : isMenuOpen ? 85 : 1 }}
      className="ck-perf-item list-none"
    >
      <motion.div
        animate={
          dimmedByDrag
            ? androidPerf
              ? { opacity: 0.56 }
              : { filter: 'blur(2.5px)', opacity: 0.56 }
            : { opacity: 1 }
        }
        transition={{ duration: 0.16 }}
      >
        <SwipeLeftDeleteSurface
          onSwipeDelete={() => onDeleteCategory(cat)}
          surfaceClass={`glass-card p-3 flex items-center gap-2.5 bg-[#FAF9F5] ${
            !cat.visible ? 'opacity-65' : ''
          } ${selected ? 'ring-2 ring-[#003F2F]/60 bg-[#003F2F]/[0.03]' : ''}`}
        >
          {onToggleSelect && (
            <RowSelectCheckbox checked={selected} onToggle={onToggleSelect} label={cat.name} />
          )}

          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.9 }}
            transition={SPRING_BOUNCY}
            onPointerDown={(e) => {
              e.stopPropagation();
              dragControls.start(e);
            }}
            className="w-7 h-11 rounded-xl bg-[#003F2F]/6 hover:bg-[#003F2F]/12 text-[#003F2F]/70 flex items-center justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing"
            title="Maintenir et glisser"
            aria-label={`Déplacer ${cat.name}`}
          >
            <GripVertical className="w-4 h-4" />
          </motion.button>

          <div
            onClick={() => onEdit(cat)}
            className="w-13 h-13 rounded-[15px] overflow-hidden bg-[#EFECE4] shrink-0 cursor-pointer"
          >
            <ShimmerImage
              src={cat.image || null}
              alt={cat.name}
              wrapperClassName="w-full h-full"
              className="w-full h-full object-cover"
              placeholderContent={
                <span className="text-xs font-bold text-[#003F2F]/75">
                  {cat.name.slice(0, 2)}
                </span>
              }
            />
          </div>

          <div onClick={() => onEdit(cat)} className="flex-1 min-w-0 cursor-pointer">
            <h3 className="text-sm font-bold text-[#003F2F] truncate">{cat.name}</h3>
            <p className="text-xs text-[#66706B]">
              Ordre #{cat.order} · {count} articles
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <BouncyButton
              onClick={() => onToggleVisible(cat)}
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                cat.visible ? 'bg-[#61CE70]/25 text-[#003F2F]' : 'bg-[#6A1413]/15 text-[#6A1413]'
              }`}
              aria-label={`Visibilité ${cat.name}`}
            >
              <motion.span
                key={cat.visible ? 'cat-on' : 'cat-off'}
                initial={{ scale: 0.65 }}
                animate={{ scale: 1 }}
                transition={SPRING_BOUNCY}
                className="flex items-center justify-center"
              >
                {cat.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </motion.span>
            </BouncyButton>

            <BouncyButton
              onClick={() => onOpenOptions(cat)}
              className="w-9 h-9 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-sm"
              aria-label={`Options catégorie ${cat.name}`}
            >
              <motion.span
                whileTap={{ rotate: 90, scale: 0.85 }}
                transition={SPRING_BOUNCY}
                className="flex items-center justify-center"
              >
                <MoreVertical className="w-4 h-4" />
              </motion.span>
            </BouncyButton>
          </div>
        </SwipeLeftDeleteSurface>
      </motion.div>

      <AnimatePresence>
        {isMenuOpen && onCloseMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -6, filter: 'blur(4px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.9, y: -6, filter: 'blur(4px)' }}
            transition={SPRING_BOUNCY}
            style={{ transformOrigin: 'top right' }}
            onClick={(e) => e.stopPropagation()}
            data-testid="category-options-sheet"
            className="absolute right-2 top-[calc(100%-6px)] z-[95] w-56 rounded-[24px] bg-[#FAF9F5] border border-[#003F2F]/16 shadow-[0_18px_40px_rgba(0,63,47,0.24)] p-2 space-y-1"
          >
            <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-[#003F2F]/8">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BC7E34] truncate">
                {cat.name}
              </span>
              <BouncyButton
                type="button"
                onClick={onCloseMenu}
                aria-label="Fermer options catégorie"
                className="w-6 h-6 rounded-full bg-[#003F2F]/8 text-[#003F2F] flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </BouncyButton>
            </div>

            <BouncyButton
              type="button"
              onClick={() => {
                onCloseMenu();
                onEdit(cat);
              }}
              className="w-full px-3 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold flex items-center gap-2.5"
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>Modifier</span>
            </BouncyButton>

            <div className="grid grid-cols-2 gap-1">
              <BouncyButton
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onMoveCategory(cat, -1);
                }}
                className="px-2.5 py-2 rounded-full text-[#003F2F] hover:bg-[#003F2F]/8 text-[11px] font-bold flex items-center justify-center gap-1"
              >
                <ArrowUp className="w-3 h-3" />
                Monter
              </BouncyButton>
              <BouncyButton
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onMoveCategory(cat, 1);
                }}
                className="px-2.5 py-2 rounded-full text-[#003F2F] hover:bg-[#003F2F]/8 text-[11px] font-bold flex items-center justify-center gap-1"
              >
                <ArrowDown className="w-3 h-3" />
                Descendre
              </BouncyButton>
            </div>

            <BouncyButton
              type="button"
              onClick={() => {
                onCloseMenu();
                onDeleteCategory(cat);
              }}
              className="w-full px-3 py-2 rounded-full bg-[#6A1413]/10 text-[#6A1413] text-xs font-bold flex items-center gap-2.5"
            >
              <AnimatedTrashIcon className="w-3.5 h-3.5" />
              <span>Supprimer</span>
            </BouncyButton>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
};

interface AdminSectionToggleCardProps {
  open: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared modular accordion section card so Admin panels stay neatly tucked behind crisp buttons.
 */
const AdminSectionToggleCard: React.FC<AdminSectionToggleCardProps> = ({
  open,
  onToggle,
  icon,
  title,
  subtitle,
  badge,
  children,
}) => (
  <div className="glass-card rounded-[28px] overflow-hidden border border-[#003F2F]/12">
    <BouncyButton
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-start"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-full bg-[#003F2F]/8 text-[#BC7E34] flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-[#003F2F] truncate">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-[#66706B] truncate">{subtitle}</div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {badge}
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={SPRING_BOUNCY}
          className="inline-flex items-center justify-center text-[#003F2F]"
        >
          <ChevronDown className="w-4 h-4" />
        </motion.span>
      </div>
    </BouncyButton>

    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <div className="px-4 pb-4 pt-3 border-t border-[#003F2F]/8 space-y-3">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

/**
 * Generates individual scannable table QR PNGs encoding `/?table=XX` so every table opens directly with its number preselected.
 */
const TableQrStudioPanel: React.FC<{
  tableCount: number;
  onCopied: (msg: string) => void;
}> = ({ tableCount, onCopied }) => {
  const count = Math.min(99, Math.max(1, Number(tableCount) || 20));
  const clientBase = (
    (import.meta.env.VITE_CLIENT_URL as string | undefined) || 'https://clickkairouan.vercel.app'
  ).replace(/\/+$/, '');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const buildAll = async () => {
      const next: Record<string, string> = {};
      for (let i = 1; i <= count; i += 1) {
        const num = String(i).padStart(2, '0');
        const url = `${clientBase}/?table=${num}`;
        next[num] = await QRCode.toDataURL(url, {
          width: 360,
          margin: 2,
          color: { dark: '#003F2F', light: '#FAF9F5' },
        });
      }
      if (active) setQrMap(next);
    };
    void buildAll();
    return () => {
      active = false;
    };
  }, [count, clientBase]);

  const allLinksText = Array.from({ length: count }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return `Table ${num}: ${clientBase}/?table=${num}`;
  }).join('\n');

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-[#003F2F]/[0.04] border border-[#003F2F]/12 p-3 text-[11px] text-[#003F2F] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="font-bold">Chaque table possède son lien unique :</div>
          <div className="font-mono-receipt text-[10px] text-[#BC7E34] break-all">
            {clientBase}/?table=01 · ?table=02 · … · ?table={String(count).padStart(2, '0')}
          </div>
        </div>
        <BouncyButton
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(allLinksText).catch(() => {});
            onCopied(`Tous les ${count} liens de tables copiés !`);
          }}
          className="px-3.5 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-[11px] font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-xs"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>Copier tous les liens ({count})</span>
        </BouncyButton>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {Array.from({ length: count }, (_, idx) => {
          const num = String(idx + 1).padStart(2, '0');
          const tableUrl = `${clientBase}/?table=${num}`;
          const imgSrc = qrMap[num];
          return (
            <div
              key={num}
              className="rounded-[22px] bg-white border border-[#003F2F]/12 p-3 flex flex-col items-center gap-2 text-center shadow-2xs"
            >
              <span className="px-2.5 py-0.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-[10px] font-extrabold tracking-wider">
                TABLE {num}
              </span>
              <ShimmerImage
                src={imgSrc || null}
                alt={`QR Table ${num}`}
                loading="eager"
                wrapperClassName="w-28 h-28 rounded-xl border border-[#003F2F]/10 bg-white"
                className="w-full h-full object-contain rounded-xl"
              />
              <div className="w-full text-[9px] font-mono-receipt text-[#66706B] truncate px-1">
                /?table={num}
              </div>
              <div className="flex items-center gap-1.5 w-full">
                {imgSrc && (
                  <a
                    href={imgSrc}
                    download={`clickairouan-table-${num}.png`}
                    className="flex-1 py-1.5 px-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-[10px] font-bold flex items-center justify-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    PNG
                  </a>
                )}
                <BouncyButton
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(tableUrl).catch(() => {});
                    onCopied(`Lien Table ${num} copié !`);
                  }}
                  className="py-1.5 px-2.5 rounded-full bg-[#003F2F]/10 text-[#003F2F] text-[10px] font-bold flex items-center justify-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  Lien
                </BouncyButton>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  store,
  categories,
  items,
  onRefreshMenu,
  onUpdateStoreLocal,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('ck_admin_unlocked') === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [verifyingPin, setVerifyingPin] = useState(false);

  const [tab, setTab] = useState<AdminTab>('items');
  const [tabAnimTick, setTabAnimTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [syncCount, setSyncCount] = useState(0);
  const [bootLoading, setBootLoading] = useState(true);

  // Local optimistic mirrors so EVERY click responds immediately in 0ms
  const [optItems, setOptItems] = useState<MenuItem[]>(items);
  const [optCategories, setOptCategories] = useState<Category[]>(categories);
  const pendingMutationsRef = useRef(0);

  useEffect(() => {
    if (pendingMutationsRef.current === 0) {
      setOptItems(items);
    }
  }, [items]);

  useEffect(() => {
    if (pendingMutationsRef.current === 0) {
      setOptCategories(categories);
    }
  }, [categories]);

  // Web Audio, WAV Fallback & Push Alerts
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const audioElPrimedRef = useRef(false);
  const firingSonarRef = useRef(false);
  const [audioBlocked, setAudioBlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('ck_admin_unlocked') === '1';
    } catch {
      return false;
    }
  });
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const knownWaiterIdsRef = useRef<Set<string>>(new Set());
  const ordersBootedRef = useRef(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ck_admin_sound') !== '0';
    } catch {
      return true;
    }
  });
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const inFlightWaiterIdsRef = useRef<Set<string>>(new Set());
  const inFlightOrderIdsRef = useRef<Set<string>>(new Set());

  // Articles filter & sort & unified slide-to-delete confirmation modal
  const [search, setSearch] = useState('');
  const [articleSearchExpanded, setArticleSearchExpanded] = useState(false);
  const articleSearchInputRef = useRef<HTMLInputElement>(null);
  const [filterCat, setFilterCat] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'all' | 'unavailable' | 'bestsellers'>('all');
  const [itemSort, setItemSort] = useState<ItemSortMode>('manual');
  const [openFilterGroup, setOpenFilterGroup] = useState<'sort' | 'cat' | 'stock' | null>(null);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null);
  const lastEditingItemRef = useRef<Partial<MenuItem> | null>(null);
  if (editingItem) lastEditingItemRef.current = editingItem;
  const activeEditingItem = editingItem || lastEditingItemRef.current;

  const [priceDraft, setPriceDraft] = useState('');
  const [variantDeltaDrafts, setVariantDeltaDrafts] = useState<Record<number, string>>({});
  const [isNewItem, setIsNewItem] = useState(false);
  const [confirmSingleDelete, setConfirmSingleDelete] = useState<
    | { kind: 'item'; item: MenuItem }
    | { kind: 'category'; cat: Category }
    | { kind: 'order'; ord: OrderRecord }
    | { kind: 'waiter'; call: WaiterCall }
    | null
  >(null);
  const [articleMenuItem, setArticleMenuItem] = useState<MenuItem | null>(null);
  const [draggingArticleId, setDraggingArticleId] = useState<string | null>(null);
  const [zoomedPreview, setZoomedPreview] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    if (editingItem) {
      setPriceDraft(editingItem.price != null ? String(editingItem.price) : '');
      const drafts: Record<number, string> = {};
      (editingItem.variants || []).forEach((v, idx) => {
        drafts[idx] = v.priceDelta != null ? String(v.priceDelta) : '0';
      });
      setVariantDeltaDrafts(drafts);
    }
    // Sync only when modal opens or targets another article/creation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(editingItem), editingItem?.id, isNewItem]);

  // Categories state
  const [editingCat, setEditingCat] = useState<Partial<Category> | null>(null);
  const lastEditingCatRef = useRef<Partial<Category> | null>(null);
  if (editingCat) lastEditingCatRef.current = editingCat;
  const activeEditingCat = editingCat || lastEditingCatRef.current;
  const [isNewCat, setIsNewCat] = useState(false);
  const [catMenuCat, setCatMenuCat] = useState<Category | null>(null);
  const [draggingCategoryId, setDraggingCategoryId] = useState<string | null>(null);
  const catReorderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Orders & Waiter calls state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [waiterCalls, setWaiterCalls] = useState<WaiterCall[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Loyalty / Fidelity Card & Funnel state
  const [loyaltyCfg, setLoyaltyCfg] = useState<LoyaltyConfig>(api.DEFAULT_LOYALTY_CONFIG);
  const [loyaltyMembers, setLoyaltyMembers] = useState<LoyaltyMember[]>([]);
  const [loyaltyNotifications, setLoyaltyNotifications] = useState<LoyaltyNotification[]>([]);
  const [loyaltySegments, setLoyaltySegments] = useState({
    engagedCount: 0,
    coldCount: 0,
    nearRewardCount: 0,
    vipCount: 0,
  });
  const [emailStatus, setEmailStatus] = useState<{
    configured: boolean;
    provider: string;
    fromAddress?: string;
    senderIsSandbox?: boolean;
  }>({
    configured: false,
    provider: 'none',
  });
  const [campaignTemplates, setCampaignTemplates] = useState<api.EmailCampaignTemplateMeta[]>([]);
  const [selectedCampaignPhase, setSelectedCampaignPhase] = useState<string>('TOUTES');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>('auto');
  const [testingProximity, setTestingProximity] = useState(false);
  const [pushSubscriberCount, setPushSubscriberCount] = useState(0);
  const [runningCampaigns, setRunningCampaigns] = useState(false);
  const [loadingLoyalty, setLoadingLoyalty] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [notifTarget, setNotifTarget] = useState('all');
  const [notifType, setNotifType] = useState<LoyaltyNotification['type']>('offer');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [sendNotifEmail, setSendNotifEmail] = useState(true);
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [testingChannels, setTestingChannels] = useState(false);
  const [channelTestSummary, setChannelTestSummary] = useState<string | null>(null);

  // Clean Collapsible Accordion & Section Toggle States
  const [storeDraft, setStoreDraft] = useState<StoreConfig>(store);
  const storeDraftRef = useRef<StoreConfig>(storeDraft);
  storeDraftRef.current = storeDraft;
  const [openSettingSection, setOpenSettingSection] = useState<SettingSectionId | null>('identity');
  const [showArticleFilters, setShowArticleFilters] = useState(false);
  const [showResolvedWaiters, setShowResolvedWaiters] = useState(false);
  const [openLoyaltySection, setOpenLoyaltySection] = useState<
    'members' | 'funnel' | 'campaign' | 'rules' | null
  >(null);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(() => new Set());
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(() => new Set());
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(() => new Set());
  const [scannerOpen, setScannerOpen] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState<{
    kind: 'items' | 'categories' | 'orders' | 'resolvedCalls';
    ids: string[];
    title: string;
  } | null>(null);
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  useEffect(() => {
    setStoreDraft({
      ...store,
      weeklyHours:
        Array.isArray(store.weeklyHours) && store.weeklyHours.length === 7
          ? store.weeklyHours
          : DEFAULT_WEEKLY_HOURS,
    });
  }, [store]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const showFailure = useCallback((msg: string) => {
    setToast(null);
    setErrorAlert(msg);
    setTimeout(() => {
      setErrorAlert((prev) => (prev === msg ? null : prev));
    }, 6500);
  }, []);

  // Unlock browser AudioContext & WAV fallback audio synchronously inside ANY mobile/desktop interaction
  const unlockAudioEngine = useCallback((options?: { skipElPrime?: boolean }) => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = createSharedAudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            audioUnlockedRef.current = true;
            setAudioBlocked(false);
          })
          .catch(() => {});
      } else if (ctx.state === 'running') {
        audioUnlockedRef.current = true;
        setAudioBlocked(false);
      }
      // iOS Safari / Android Chrome requires starting an active WebAudio node inside a user gesture
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        gain.gain.setValueAtTime(0.0001, now);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.015);
      } catch {
        // ignore unlock blip failure before first gesture
      }
    }

    if (!audioElRef.current) {
      audioElRef.current = createSonarAudioElement();
    }
    const el = audioElRef.current;
    if (el && !audioElPrimedRef.current && !options?.skipElPrime) {
      audioElPrimedRef.current = true;
      try {
        el.muted = true;
        el.volume = 0;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          void p
            .then(() => {
              if (!firingSonarRef.current) {
                el.pause();
                el.currentTime = 0;
              }
              el.muted = false;
              el.volume = 1;
              audioUnlockedRef.current = true;
              setAudioBlocked(false);
            })
            .catch(() => {
              audioElPrimedRef.current = false;
              el.muted = false;
              el.volume = 1;
            });
        }
      } catch {
        audioElPrimedRef.current = false;
      }
    }
  }, []);

  const fireSonarNow = useCallback(async () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = createSharedAudioCtx();
    }
    if (!audioElRef.current) {
      audioElRef.current = createSonarAudioElement();
    }
    firingSonarRef.current = true;
    try {
      const ok = await triggerSonarPulse(audioCtxRef.current, audioElRef.current);
      if (ok) {
        audioUnlockedRef.current = true;
        audioElPrimedRef.current = true;
      }
      setAudioBlocked(!ok);
    } finally {
      firingSonarRef.current = false;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([260, 100, 260, 100, 320]);
      } catch {
        // ignore vibration restriction
      }
    }
  }, []);

  useEffect(() => {
    const handleUnlock = () => unlockAudioEngine();
    window.addEventListener('pointerdown', handleUnlock, { capture: true, passive: true });
    window.addEventListener('touchstart', handleUnlock, { capture: true, passive: true });
    window.addEventListener('click', handleUnlock, { capture: true, passive: true });
    window.addEventListener('keydown', handleUnlock, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock, { capture: true });
      window.removeEventListener('touchstart', handleUnlock, { capture: true });
      window.removeEventListener('click', handleUnlock, { capture: true });
      window.removeEventListener('keydown', handleUnlock, { capture: true });
    };
  }, [unlockAudioEngine]);

  /**
   * Optimistic Execution Engine:
   * - Applies UI updates synchronously at 0ms
   * - Syncs with backend asynchronously
   * - Rolls back & notifies clearly if backend fails
   */
  const runOptimistic = useCallback(
    async ({
      apply,
      rollback,
      work,
      okMsg,
      errPrefix,
      refreshAfter = false,
    }: {
      apply: () => void;
      rollback: () => void;
      work: () => Promise<unknown>;
      okMsg?: string;
      errPrefix: string;
      refreshAfter?: boolean;
    }) => {
      apply();
      if (okMsg) showToast(okMsg);
      pendingMutationsRef.current += 1;
      setSyncCount((c) => c + 1);
      try {
        await work();
        if (refreshAfter) {
          onRefreshMenu().catch(() => {});
        }
      } catch (err) {
        rollback();
        const reason = err instanceof Error ? err.message : 'Erreur réseau ou serveur';
        showFailure(`${errPrefix} : ${reason}`);
      } finally {
        pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
        setSyncCount((c) => Math.max(0, c - 1));
      }
    },
    [onRefreshMenu, showFailure, showToast]
  );

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      unlockAudioEngine({ skipElPrime: next });
      try {
        localStorage.setItem('ck_admin_sound', next ? '1' : '0');
      } catch {
        // ignore
      }
      if (next) void fireSonarNow();
      return next;
    });
  };

  const enableAdminPush = async () => {
    unlockAudioEngine({ skipElPrime: true });
    void fireSonarNow();
    const res = await api.subscribeWebPush('admin_staff');
    setPushSubscribed(res.permission === 'granted');
    showToast(
      res.permission === 'granted'
        ? 'Alertes Web Push activées sur cet appareil'
        : 'Autorisez les notifications dans les réglages navigateur'
    );
  };

  const loadOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingOrders(true);
      try {
        const [list, calls] = await Promise.all([api.fetchOrders(), api.fetchWaiterCalls()]);

        if (ordersBootedRef.current) {
          const newPendingOrders = list.filter(
            (o) => !knownOrderIdsRef.current.has(o.id) && o.status === 'pending'
          );
          const newPendingWaiters = calls.filter(
            (c) => !knownWaiterIdsRef.current.has(c.id) && c.status === 'pending'
          );

          let rangThisPoll = false;
          if (newPendingOrders.length > 0) {
            try {
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                const first = newPendingOrders[0];
                new Notification(`Nouvelle commande #${first.orderNumber || first.id.slice(-4)}`, {
                  body: `Table ${first.tableNumber} - ${first.items.reduce((s, it) => s + (it.quantity || 1), 0)} art. (${first.total.toFixed(2)} DT)`,
                  tag: `ck-order-${first.id}`,
                });
              }
            } catch {
              // ignore Notification failure
            }
            if (soundEnabled) {
              rangThisPoll = true;
              void fireSonarNow();
              window.setTimeout(() => {
                void fireSonarNow();
              }, 950);
            }
          }
          if (newPendingWaiters.length > 0) {
            try {
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                const firstCall = newPendingWaiters[0];
                new Notification(`Appel Serveur - Table ${firstCall.tableNumber}`, {
                  body: 'Un client demande le serveur immédiatement.',
                  tag: `ck-waiter-${firstCall.id}`,
                });
              }
            } catch {
              // ignore Notification failure
            }
            if (soundEnabled && !rangThisPoll) {
              void fireSonarNow();
            }
          }
        }
        knownOrderIdsRef.current = new Set(list.map((o) => o.id));
        knownWaiterIdsRef.current = new Set(calls.map((c) => c.id));
        ordersBootedRef.current = true;

        setOrders((prev) => {
          const next =
            inFlightOrderIdsRef.current.size === 0
              ? list
              : (() => {
                  const prevMap = new Map(prev.map((o) => [o.id, o]));
                  return list.map((o) =>
                    inFlightOrderIdsRef.current.has(o.id) && prevMap.has(o.id)
                      ? prevMap.get(o.id)!
                      : o
                  );
                })();
          if (
            prev.length === next.length &&
            prev.every(
              (o, idx) =>
                o.id === next[idx].id &&
                o.status === next[idx].status &&
                o.createdAt === next[idx].createdAt &&
                o.total === next[idx].total &&
                o.items.length === next[idx].items.length
            )
          ) {
            return prev;
          }
          return next;
        });
        setWaiterCalls((prev) => {
          const next =
            inFlightWaiterIdsRef.current.size === 0
              ? calls
              : (() => {
                  const prevMap = new Map(prev.map((c) => [c.id, c]));
                  return calls.map((c) =>
                    inFlightWaiterIdsRef.current.has(c.id) && prevMap.has(c.id)
                      ? prevMap.get(c.id)!
                      : c
                  );
                })();
          if (
            prev.length === next.length &&
            prev.every(
              (c, idx) =>
                c.id === next[idx].id &&
                c.status === next[idx].status &&
                c.createdAt === next[idx].createdAt &&
                c.tableNumber === next[idx].tableNumber
            )
          ) {
            return prev;
          }
          return next;
        });
      } catch {
        // silent poll errors do not overwrite UI
      } finally {
        if (!silent) setLoadingOrders(false);
      }
    },
    [fireSonarNow, soundEnabled]
  );

  const loadLoyalty = useCallback(async () => {
    setLoadingLoyalty(true);
    try {
      const data = await api.fetchLoyaltyAdminData();
      setLoyaltyCfg(data.loyaltyConfig);
      setLoyaltyMembers(data.members);
      setLoyaltyNotifications(data.notifications);
      if (data.segments) setLoyaltySegments(data.segments);
      if (data.emailStatus) setEmailStatus(data.emailStatus);
      if (Array.isArray(data.templates)) setCampaignTemplates(data.templates);
      if (typeof data.pushSubscriberCount === 'number') {
        setPushSubscriberCount(data.pushSubscriberCount);
      }
    } catch (err) {
      showFailure(err instanceof Error ? err.message : 'Erreur chargement fidélité');
    } finally {
      setLoadingLoyalty(false);
    }
  }, [showFailure]);

  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    const bootstrap = async () => {
      setBootLoading(true);
      await loadOrders(true);
      if (active) setBootLoading(false);
    };
    bootstrap();

    const onWake = () => {
      void loadOrders(true);
    };
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onWake);
    const iv = setInterval(() => {
      void loadOrders(true);
    }, 1800);

    let dailyResetTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleNextDailyReset = () => {
      const waitMs = Math.min(86400000, api.getMsUntilNextDailyReset() + 1500);
      dailyResetTimer = setTimeout(() => {
        if (!active) return;
        setSelectedOrderIds(new Set());
        void loadOrders(true);
        scheduleNextDailyReset();
      }, waitMs);
    };
    scheduleNextDailyReset();

    return () => {
      active = false;
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
      clearInterval(iv);
      if (dailyResetTimer) clearTimeout(dailyResetTimer);
    };
  }, [unlocked, loadOrders]);

  useEffect(() => {
    if (!unlocked) return;
    if (tab === 'loyalty') {
      loadLoyalty();
    }
  }, [unlocked, tab, loadLoyalty]);

  // Looping Waiter Sonar: rings repeatedly while ANY waiter call has status === 'pending'
  const pendingWaiterCalls = useMemo(
    () => waiterCalls.filter((c) => c.status === 'pending'),
    [waiterCalls]
  );
  const hasPendingWaiter = pendingWaiterCalls.length > 0;

  useBodyScrollLock(
    Boolean(
      unlocked &&
        (hasPendingWaiter ||
          confirmSingleDelete ||
          confirmBulkDelete ||
          articleMenuItem ||
          catMenuCat)
    )
  );

  useEffect(() => {
    if (!unlocked || !hasPendingWaiter || !soundEnabled) return;
    unlockAudioEngine({ skipElPrime: true });
    void fireSonarNow();
    const sonarTimer = setInterval(() => {
      void fireSonarNow();
    }, 1600);
    return () => clearInterval(sonarTimer);
  }, [unlocked, hasPendingWaiter, soundEnabled, unlockAudioEngine, fireSonarNow]);

  const tryUnlock = async (code: string) => {
    if (verifyingPin) return;
    unlockAudioEngine();
    setPinError(false);
    setVerifyingPin(true);
    try {
      const ok = await api.verifyAdminPin(code);
      if (ok) {
        setUnlocked(true);
        setPinError(false);
        try {
          sessionStorage.setItem('ck_admin_unlocked', '1');
        } catch {
          // ignore
        }
      } else {
        setPinError(true);
        setPinInput('');
      }
    } catch {
      setPinError(true);
    } finally {
      setVerifyingPin(false);
    }
  };

  const sortedCategories = useMemo(
    () => [...optCategories].sort((a, b) => a.order - b.order),
    [optCategories]
  );

  const catNameMap = useMemo(() => {
    const m = new Map<string, string>();
    optCategories.forEach((c) => m.set(c.id, prettifyCategoryName(c.name)));
    return m;
  }, [optCategories]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = [...optItems].filter((it) => {
      if (filterCat !== 'ALL' && it.categoryId !== filterCat) return false;
      if (stockFilter === 'unavailable' && it.available) return false;
      if (stockFilter === 'bestsellers' && !it.isBestseller) return false;
      if (q) {
        return (
          it.name.toLowerCase().includes(q) ||
          it.description.toLowerCase().includes(q) ||
          it.ingredient.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (itemSort === 'created-desc') {
      return filtered.sort(
        (a, b) =>
          getTimestampScore(b.createdAt, b.id) - getTimestampScore(a.createdAt, a.id) ||
          a.order - b.order
      );
    }
    if (itemSort === 'edited-desc') {
      return filtered.sort(
        (a, b) =>
          getTimestampScore(b.updatedAt || b.createdAt, b.id) -
            getTimestampScore(a.updatedAt || a.createdAt, a.id) ||
          a.order - b.order
      );
    }
    if (itemSort === 'name-asc') {
      return filtered.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
    if (itemSort === 'price-asc') {
      return filtered.sort((a, b) => a.price - b.price);
    }
    return filtered.sort((a, b) => a.order - b.order);
  }, [optItems, filterCat, stockFilter, search, itemSort]);

  const canDragReorder =
    itemSort === 'manual' && !search.trim() && stockFilter === 'all';

  // ==================== OPTIMISTIC HANDLERS ====================

  const handleToggleAvailable = (item: MenuItem) => {
    const prevSnapshot = optItems;
    const nextAvail = !item.available;
    runOptimistic({
      apply: () =>
        setOptItems((cur) =>
          cur.map((it) =>
            it.id === item.id
              ? { ...it, available: nextAvail, updatedAt: new Date().toISOString() }
              : it
          )
        ),
      rollback: () => setOptItems(prevSnapshot),
      work: () => api.updateMenuItem(item.id, { available: nextAvail }),
      okMsg: nextAvail ? `${item.name} remis disponible` : `${item.name} marqué épuisé`,
      errPrefix: `Disponibilité « ${item.name} »`,
    });
  };

  const handleToggleBestseller = (item: MenuItem) => {
    const prevSnapshot = optItems;
    const nextBest = !item.isBestseller;
    runOptimistic({
      apply: () =>
        setOptItems((cur) =>
          cur.map((it) =>
            it.id === item.id
              ? { ...it, isBestseller: nextBest, updatedAt: new Date().toISOString() }
              : it
          )
        ),
      rollback: () => setOptItems(prevSnapshot),
      work: () => api.updateMenuItem(item.id, { isBestseller: nextBest }),
      okMsg: nextBest ? `${item.name} en Best-seller` : `${item.name} retiré des Best-sellers`,
      errPrefix: `Statut Best-seller « ${item.name} »`,
    });
  };

  const reorderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleDragReorder = (reorderedVisible: MenuItem[]) => {
    const prevSnapshot = optItems;
    // Rebuild complete list keeping non-filtered items in their relative spots if a category filter is active
    const visibleIds = new Set(reorderedVisible.map((i) => i.id));
    let vi = 0;
    const rebuilt = [...optItems]
      .sort((a, b) => a.order - b.order)
      .map((it) => {
        if (visibleIds.has(it.id)) {
          return reorderedVisible[vi++];
        }
        return it;
      })
      .map((it, idx) => ({ ...it, order: idx + 1 }));

    setOptItems(rebuilt);

    if (reorderTimerRef.current) clearTimeout(reorderTimerRef.current);
    reorderTimerRef.current = setTimeout(() => {
      runOptimistic({
        apply: () => {},
        rollback: () => setOptItems(prevSnapshot),
        work: () => api.reorderMenuItems(rebuilt.map((i) => i.id)),
        okMsg: 'Ordre enregistré',
        errPrefix: 'Réorganisation des articles',
      });
    }, 320);
  };

  const handleDuplicateItem = (item: MenuItem) => {
    const prevSnapshot = optItems;
    const tempId = `item_dup_${Date.now()}`;
    const nowIso = new Date().toISOString();
    const optimisticCopy: MenuItem = {
      ...item,
      id: tempId,
      name: `${item.name} (copie)`,
      order: optItems.length + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    runOptimistic({
      apply: () => setOptItems((cur) => [...cur, optimisticCopy]),
      rollback: () => setOptItems(prevSnapshot),
      work: async () => {
        const created = await api.createMenuItem({
          ...item,
          id: undefined,
          name: `${item.name} (copie)`,
          order: prevSnapshot.length + 1,
        });
        setOptItems((cur) => cur.map((x) => (x.id === tempId ? created : x)));
      },
      okMsg: `Article dupliqué : ${item.name}`,
      errPrefix: `Duplication « ${item.name} »`,
    });
  };

  const handleConfirmSingleDelete = () => {
    const target = confirmSingleDelete;
    if (!target) return;
    setConfirmSingleDelete(null);

    if (target.kind === 'item') {
      const item = target.item;
      const prevSnapshot = optItems;
      if (editingItem?.id === item.id) setEditingItem(null);
      runOptimistic({
        apply: () => setOptItems((cur) => cur.filter((it) => it.id !== item.id)),
        rollback: () => setOptItems(prevSnapshot),
        work: () => api.deleteMenuItem(item.id),
        okMsg: `Supprimé : ${item.name}`,
        errPrefix: `Suppression « ${item.name} »`,
      });
    } else if (target.kind === 'category') {
      const cat = target.cat;
      const prevSnapshot = optCategories;
      runOptimistic({
        apply: () => setOptCategories((cur) => cur.filter((c) => c.id !== cat.id)),
        rollback: () => setOptCategories(prevSnapshot),
        work: () => api.deleteCategory(cat.id),
        okMsg: 'Catégorie supprimée',
        errPrefix: `Suppression « ${cat.name} »`,
      });
    } else if (target.kind === 'order') {
      const ord = target.ord;
      const prevOrders = orders;
      inFlightOrderIdsRef.current.add(ord.id);
      runOptimistic({
        apply: () => setOrders((cur) => cur.filter((o) => o.id !== ord.id)),
        rollback: () => setOrders(prevOrders),
        work: async () => {
          try {
            await api.bulkDeleteOrders([ord.id]);
          } finally {
            inFlightOrderIdsRef.current.delete(ord.id);
          }
        },
        okMsg: `Commande #${ord.orderNumber} supprimée`,
        errPrefix: `Suppression commande #${ord.orderNumber}`,
      });
    } else if (target.kind === 'waiter') {
      const call = target.call;
      const prevSnapshot = waiterCalls;
      inFlightWaiterIdsRef.current.add(call.id);
      runOptimistic({
        apply: () => setWaiterCalls((cur) => cur.filter((c) => c.id !== call.id)),
        rollback: () => setWaiterCalls(prevSnapshot),
        work: async () => {
          try {
            await api.deleteWaiterCall(call.id);
          } finally {
            inFlightWaiterIdsRef.current.delete(call.id);
          }
        },
        okMsg: `Appel Table ${call.tableNumber} supprimé`,
        errPrefix: `Suppression appel Table ${call.tableNumber}`,
      });
    }
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editingItem?.name?.trim();
    if (!editingItem || !cleanName) return;
    const draft = { ...editingItem, name: cleanName };
    const prevSnapshot = optItems;
    const nowIso = new Date().toISOString();
    setEditingItem(null);

    if (isNewItem) {
      const tempId = `item_tmp_${Date.now()}`;
      const newOpt: MenuItem = {
        id: tempId,
        categoryId: String(draft.categoryId || sortedCategories[0]?.id || ''),
        name: cleanName,
        description: String(draft.description || '').trim(),
        ingredient: String(draft.ingredient || '').trim(),
        price: Number(draft.price) || 0,
        image: draft.image || '',
        order: optItems.length + 1,
        available: draft.available !== false,
        isBestseller: Boolean(draft.isBestseller),
        isNew: Boolean(draft.isNew),
        rating: Number(draft.rating) || 4.8,
        variants: Array.isArray(draft.variants) ? draft.variants : [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      runOptimistic({
        apply: () => setOptItems((cur) => [...cur, newOpt]),
        rollback: () => setOptItems(prevSnapshot),
        work: async () => {
          const saved = await api.createMenuItem(draft);
          setOptItems((cur) => cur.map((x) => (x.id === tempId ? saved : x)));
        },
        okMsg: `Article créé : ${draft.name}`,
        errPrefix: `Création « ${draft.name} »`,
      });
    } else if (draft.id) {
      const targetId = draft.id;
      runOptimistic({
        apply: () =>
          setOptItems((cur) =>
            cur.map((it) => (it.id === targetId ? ({ ...it, ...draft, updatedAt: nowIso } as MenuItem) : it))
          ),
        rollback: () => setOptItems(prevSnapshot),
        work: () => api.updateMenuItem(targetId, draft),
        okMsg: `Enregistré : ${draft.name}`,
        errPrefix: `Sauvegarde « ${draft.name} »`,
      });
    }
  };

  const handleImageUpload = (file: File, onDone: (uploadedUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      setSyncCount((c) => c + 1);
      try {
        const uploadedUrl = await api.uploadImageDataUrl(dataUrl, file.name);
        onDone(uploadedUrl);
        showToast('Photo téléversée avec succès');
      } catch (err) {
        showFailure(
          `Échec upload photo : ${err instanceof Error ? err.message : 'erreur serveur'}`
        );
      } finally {
        setSyncCount((c) => Math.max(0, c - 1));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editingCat?.name?.trim();
    if (!editingCat || !cleanName) return;
    const draft = { ...editingCat, name: cleanName };
    const prevSnapshot = optCategories;
    setEditingCat(null);

    if (isNewCat) {
      const tempId = `cat_tmp_${Date.now()}`;
      const optCat: Category = {
        id: tempId,
        name: cleanName,
        order: optCategories.length + 1,
        image: draft.image || '',
        visible: draft.visible !== false,
      };
      runOptimistic({
        apply: () => setOptCategories((cur) => [...cur, optCat]),
        rollback: () => setOptCategories(prevSnapshot),
        work: async () => {
          const saved = await api.createCategory(draft);
          setOptCategories((cur) => cur.map((c) => (c.id === tempId ? saved : c)));
        },
        okMsg: `Catégorie créée : ${draft.name}`,
        errPrefix: `Création catégorie « ${draft.name} »`,
      });
    } else if (draft.id) {
      const id = draft.id;
      runOptimistic({
        apply: () =>
          setOptCategories((cur) =>
            cur.map((c) => (c.id === id ? ({ ...c, ...draft } as Category) : c))
          ),
        rollback: () => setOptCategories(prevSnapshot),
        work: () => api.updateCategory(id, draft),
        okMsg: 'Catégorie mise à jour',
        errPrefix: 'Mise à jour catégorie',
      });
    }
  };

  const handleMoveCategory = (cat: Category, dir: -1 | 1) => {
    const idx = sortedCategories.findIndex((c) => c.id === cat.id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= sortedCategories.length) return;
    const prevSnapshot = optCategories;
    const copy = [...sortedCategories];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    const withOrders = copy.map((c, i) => ({ ...c, order: i + 1 }));

    runOptimistic({
      apply: () => setOptCategories(withOrders),
      rollback: () => setOptCategories(prevSnapshot),
      work: () => api.reorderCategories(withOrders.map((c) => c.id)),
      errPrefix: 'Réorganisation catégories',
    });
  };

  const handleDragReorderCategories = (nextCats: Category[]) => {
    const prevSnapshot = optCategories;
    const withOrders = nextCats.map((c, i) => ({ ...c, order: i + 1 }));
    setOptCategories(withOrders);

    if (catReorderTimerRef.current) clearTimeout(catReorderTimerRef.current);
    catReorderTimerRef.current = setTimeout(() => {
      runOptimistic({
        apply: () => {},
        rollback: () => setOptCategories(prevSnapshot),
        work: () => api.reorderCategories(withOrders.map((c) => c.id)),
        okMsg: 'Ordre des catégories enregistré',
        errPrefix: 'Réorganisation catégories',
      });
    }, 320);
  };

  const handleToggleCatVisible = (cat: Category) => {
    const prevSnapshot = optCategories;
    const nextVis = !cat.visible;
    runOptimistic({
      apply: () =>
        setOptCategories((cur) =>
          cur.map((c) => (c.id === cat.id ? { ...c, visible: nextVis } : c))
        ),
      rollback: () => setOptCategories(prevSnapshot),
      work: () => api.updateCategory(cat.id, { visible: nextVis }),
      okMsg: nextVis ? `${cat.name} visible` : `${cat.name} masquée`,
      errPrefix: `Visibilité « ${cat.name} »`,
    });
  };

  const handleDeleteCategory = (cat: Category) => {
    setConfirmSingleDelete({ kind: 'category', cat });
  };

  const handleOrderStatus = (ord: OrderRecord, status: OrderRecord['status']) => {
    if (ord.status === status) return;
    const prevSnapshot = orders;
    inFlightOrderIdsRef.current.add(ord.id);
    runOptimistic({
      apply: () =>
        setOrders((cur) => cur.map((o) => (o.id === ord.id ? { ...o, status } : o))),
      rollback: () => setOrders(prevSnapshot),
      work: async () => {
        try {
          await api.updateOrderStatus(ord.id, status);
        } finally {
          inFlightOrderIdsRef.current.delete(ord.id);
        }
      },
      okMsg: `Commande #${ord.orderNumber} : ${
        status === 'served' ? 'Servie' : status === 'preparing' ? 'En préparation' : 'Reçue'
      }`,
      errPrefix: `Statut commande #${ord.orderNumber}`,
    });
  };

  const handleBulkOrderStatus = (ids: string[], status: OrderRecord['status']) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const targets = orders.filter((o) => idSet.has(o.id) && o.status !== status);
    if (targets.length === 0) {
      setSelectedOrderIds(new Set());
      showToast(status === 'served' ? 'Commandes déjà servies' : 'Statut déjà appliqué');
      return;
    }
    const prevSnapshot = orders;
    targets.forEach((o) => inFlightOrderIdsRef.current.add(o.id));
    runOptimistic({
      apply: () => {
        setOrders((cur) => cur.map((o) => (idSet.has(o.id) ? { ...o, status } : o)));
        setSelectedOrderIds(new Set());
      },
      rollback: () => setOrders(prevSnapshot),
      work: async () => {
        try {
          await Promise.all(targets.map((o) => api.updateOrderStatus(o.id, status)));
        } finally {
          targets.forEach((o) => inFlightOrderIdsRef.current.delete(o.id));
        }
      },
      okMsg: `${targets.length} commande(s) marquée(s) ${
        status === 'served' ? 'servie(s)' : status === 'preparing' ? 'en préparation' : 'reçue(s)'
      }`,
      errPrefix: 'Mise à jour groupée commandes',
    });
  };

  const handleWaiterStatus = (call: WaiterCall, nextStatus: WaiterCall['status']) => {
    const prevSnapshot = waiterCalls;
    inFlightWaiterIdsRef.current.add(call.id);
    runOptimistic({
      apply: () =>
        setWaiterCalls((cur) =>
          cur.map((c) => (c.id === call.id ? { ...c, status: nextStatus } : c))
        ),
      rollback: () => setWaiterCalls(prevSnapshot),
      work: async () => {
        try {
          await api.updateWaiterCallStatus(call.id, nextStatus);
        } finally {
          inFlightWaiterIdsRef.current.delete(call.id);
        }
      },
      okMsg:
        nextStatus === 'acknowledged'
          ? `Table ${call.tableNumber} prise en charge`
          : `Appel Table ${call.tableNumber} résolu`,
      errPrefix: `Appel Table ${call.tableNumber}`,
    });
  };

  const handleDeleteWaiterCall = (call: WaiterCall) => {
    setConfirmSingleDelete({ kind: 'waiter', call });
  };

  const toggleSelectionId = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmBulkDelete = () => {
    if (!confirmBulkDelete) return;
    const { kind, ids } = confirmBulkDelete;
    const idSet = new Set(ids);
    setConfirmBulkDelete(null);

    if (kind === 'items') {
      const prevItems = optItems;
      runOptimistic({
        apply: () => {
          setOptItems((cur) => cur.filter((x) => !idSet.has(x.id)));
          setSelectedItemIds(new Set());
        },
        rollback: () => setOptItems(prevItems),
        work: () => api.bulkDeleteMenuItems(ids),
        okMsg: `${ids.length} article(s) supprimé(s)`,
        errPrefix: 'Suppression articles',
        refreshAfter: true,
      });
    } else if (kind === 'categories') {
      const prevCats = optCategories;
      runOptimistic({
        apply: () => {
          setOptCategories((cur) => cur.filter((x) => !idSet.has(x.id)));
          setSelectedCategoryIds(new Set());
        },
        rollback: () => setOptCategories(prevCats),
        work: () => api.bulkDeleteCategories(ids),
        okMsg: `${ids.length} catégorie(s) supprimée(s)`,
        errPrefix: 'Suppression catégories',
        refreshAfter: true,
      });
    } else if (kind === 'orders') {
      const prevOrders = orders;
      ids.forEach((id) => inFlightOrderIdsRef.current.add(id));
      runOptimistic({
        apply: () => {
          setOrders((cur) => cur.filter((o) => !idSet.has(o.id)));
          setSelectedOrderIds(new Set());
        },
        rollback: () => setOrders(prevOrders),
        work: async () => {
          try {
            await api.bulkDeleteOrders(ids);
          } finally {
            ids.forEach((id) => inFlightOrderIdsRef.current.delete(id));
          }
        },
        okMsg: `${ids.length} commande(s) supprimée(s)`,
        errPrefix: 'Suppression commandes',
      });
    } else {
      const prevCalls = waiterCalls;
      ids.forEach((id) => inFlightWaiterIdsRef.current.add(id));
      runOptimistic({
        apply: () => setWaiterCalls((cur) => cur.filter((c) => !idSet.has(c.id))),
        rollback: () => setWaiterCalls(prevCalls),
        work: async () => {
          try {
            await api.bulkDeleteWaiterCalls(ids);
          } finally {
            ids.forEach((id) => inFlightWaiterIdsRef.current.delete(id));
          }
        },
        okMsg: `Historique effacé (${ids.length})`,
        errPrefix: 'Effacement historique appels',
      });
    }
  };

  const persistStoreFields = (nextDraft: StoreConfig, okMsg = 'Paramètres enregistrés') => {
    const prevStore = store;
    runOptimistic({
      apply: () => {
        setStoreDraft(nextDraft);
        onUpdateStoreLocal(nextDraft);
      },
      rollback: () => {
        onUpdateStoreLocal(prevStore);
        setStoreDraft(prevStore);
      },
      work: async () => {
        const saved = await api.updateStoreConfig(nextDraft);
        onUpdateStoreLocal(saved);
      },
      okMsg,
      errPrefix: 'Sauvegarde des paramètres',
    });
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    persistStoreFields({ ...storeDraft });
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (!pwdCurrent.trim()) {
      setPwdError('Saisissez votre mot de passe actuel.');
      return;
    }
    if (pwdNew.trim().length < 4) {
      setPwdError('Le nouveau mot de passe doit faire au moins 4 caractères.');
      return;
    }
    if (pwdNew.trim() !== pwdConfirm.trim()) {
      setPwdError('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }
    setPwdSaving(true);
    try {
      await api.changeAdminPassword(pwdCurrent.trim(), pwdNew.trim());
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
      showToast('Mot de passe Admin modifié avec succès');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Échec du changement de mot de passe.');
    } finally {
      setPwdSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ store, categories: optCategories, items: optItems }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clickairouan-menu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetMenu = async () => {
    if (
      !window.confirm(
        'Réinitialiser toute la carte aux valeurs extraites originales (e-shkoon) ?'
      )
    )
      return;
    setSyncCount((c) => c + 1);
    try {
      await api.resetMenuToDefault();
      await onRefreshMenu();
      showToast('Menu réinitialisé avec succès');
    } catch (err) {
      showFailure(err instanceof Error ? err.message : 'Échec réinitialisation');
    } finally {
      setSyncCount((c) => Math.max(0, c - 1));
    }
  };

  // ==================== PIN / PASSWORD LOCK GATE ====================
  if (!unlocked) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-[100dvh] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-sm glass-card rounded-[32px] p-6 sm:p-7 space-y-5 text-center shadow-2xl">
          <div className="flex items-center justify-center">
            <ShimmerImage
              src={store.iconUrl || store.logoUrl || '/images/brand/clickairouan-icon.png'}
              alt={store.name}
              loading="eager"
              wrapperClassName="w-11 h-11 rounded-xl"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>

          <div className="space-y-1">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shadow-lg">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#003F2F] pt-2">Admin Studio</h1>
            <p className="text-xs text-[#66706B]">
              Gestion du menu, des appels serveur et fidélité de {store.name}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              tryUnlock(pinInput);
            }}
            className="space-y-3"
          >
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              disabled={verifyingPin}
              placeholder="Code PIN"
              autoFocus
              className={`w-full text-center tracking-[0.28em] text-lg font-bold py-3.5 px-4 rounded-2xl glass-panel border focus:outline-none transition-opacity ${
                verifyingPin ? 'opacity-65' : ''
              } ${
                pinError
                  ? 'border-[#6A1413]/70'
                  : 'border-[#003F2F]/15 focus:border-[#003F2F]/45'
              }`}
            />
            {pinError && (
              <p className="text-xs font-semibold text-[#6A1413]">
                Identifiant incorrect. Veuillez réessayer.
              </p>
            )}

            {verifyingPin ? (
              <motion.div
                key="pin-skeleton"
                initial={{ opacity: 0.5, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.16 }}
                className="space-y-2 py-1"
                aria-busy="true"
              >
                <div
                  data-testid="admin-login-ios-spinner"
                  className="h-12 w-full rounded-full bg-[#003F2F]/12 flex items-center justify-center gap-2.5 text-xs font-bold text-[#003F2F]"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-5 h-5 text-[#003F2F] animate-spin [animation-duration:0.85s]"
                    aria-label="Chargement"
                  >
                    {Array.from({ length: 12 }).map((_, i) => (
                      <line
                        key={i}
                        x1="12"
                        y1="2.5"
                        x2="12"
                        y2="6.3"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        transform={`rotate(${i * 30} 12 12)`}
                        opacity={(i + 1) / 12}
                      />
                    ))}
                  </svg>
                </div>
              </motion.div>
            ) : (
              <BouncyButton
                type="submit"
                className="w-full py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm shadow-lg shadow-[#003F2F]/25 flex items-center justify-center gap-2"
              >
                <Unlock className="w-4 h-4" />
                Déverrouiller l’administration
              </BouncyButton>
            )}
          </form>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      key="admin-dashboard"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="min-h-[100dvh] pb-24 overflow-x-hidden"
    >
      {/* Floating Success Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.92, transition: { duration: 0.12 } }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] px-4 py-2.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold shadow-2xl flex items-center gap-2 max-w-[92vw]"
          >
            <Check className="w-4 h-4 text-white shrink-0" />
            <span className="truncate">{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loud Background-Failure Error Banner (Guarantees visibility if a save fails) */}
      <AnimatePresence>
        {errorAlert && (
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-[95] px-4 py-3 rounded-2xl bg-[#6A1413] text-white text-xs font-bold shadow-2xl border border-white/25 flex items-center gap-2.5 max-w-[92vw]"
          >
            <AlertTriangle className="w-4 h-4 text-[#DFAF71] shrink-0" />
            <span className="flex-1">{errorAlert}</span>
            <BouncyButton
              type="button"
              onClick={() => setErrorAlert(null)}
              className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center shrink-0"
              aria-label="Fermer erreur"
            >
              <motion.span
                whileTap={{ rotate: 90, scale: 0.85 }}
                transition={SPRING_BOUNCY}
                className="flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </motion.span>
            </BouncyButton>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Top Admin Header (No Admin-to-Client Link!) */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 lg:px-10 pt-2.5 pb-2">
        <div
          data-testid="admin-header-shell"
          className="max-w-5xl mx-auto grid grid-cols-1"
          style={{ gridTemplateRows: 'auto minmax(0, 1fr) minmax(0, 1fr)' }}
        >
          <div
            data-testid="admin-header-big-card"
            aria-hidden="true"
            className="col-start-1 row-start-1 row-span-2 glass-card rounded-[32px] pointer-events-none"
          />

          <div className="col-start-1 row-start-1 relative z-10 flex items-center justify-between gap-2 px-4 pt-3 pb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {tab !== 'items' && (
                <BackButton
                  onClick={() => setTab('items')}
                  iconClassName="w-4 h-4"
                  aria-label="Retour aux articles"
                  className="w-10 h-10 rounded-full glass-card border border-[#003F2F]/20 text-[#003F2F] flex items-center justify-center shrink-0"
                />
              )}
              <div className="min-w-0 flex items-center gap-2">
                <ShimmerImage
                  src={store.iconUrl || store.logoUrl || '/images/brand/clickairouan-icon.png'}
                  alt={store.name}
                  loading="eager"
                  wrapperClassName="w-7 h-7 rounded-full bg-white border border-[#003F2F]/12 p-0.5 shrink-0"
                  className="w-full h-full rounded-full object-contain"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-sm sm:text-base font-bold text-[#003F2F] truncate">
                      {store.name}
                    </h1>
                    {syncCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DFAF71]/30 text-[#003F2F] text-[10px] font-bold shrink-0">
                        <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                        Sync
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#66706B] truncate">
                    {optItems.length} art. · {optCategories.length} cat.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <BouncyButton
                onClick={toggleSound}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  soundEnabled
                    ? 'bg-[#003F2F]/10 text-[#003F2F]'
                    : 'bg-[#6A1413]/12 text-[#6A1413]'
                }`}
                title={soundEnabled ? 'Son sonar activé' : 'Son coupé'}
                aria-label="Son alerte"
              >
                <motion.span
                  key={soundEnabled ? 'snd-on' : 'snd-off'}
                  initial={{ scale: 0.6, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  whileTap={{ scale: 0.85, rotate: 12 }}
                  transition={SPRING_BOUNCY}
                  className="flex items-center justify-center"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </motion.span>
              </BouncyButton>

              <BouncyButton
                onClick={enableAdminPush}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  pushSubscribed ? 'bg-[#61CE70]/25 text-[#003F2F]' : 'glass-card text-[#003F2F]'
                }`}
                title="Activer alertes navigateur & tester sonnerie"
                aria-label="Notifications serveur"
              >
                <motion.span
                  whileTap={{ rotate: [-18, 18, -10, 0], scale: 0.88 }}
                  transition={SPRING_BOUNCY}
                  className="flex items-center justify-center"
                >
                  <Bell className="w-4 h-4" />
                </motion.span>
              </BouncyButton>

              <BouncyButton
                onClick={() => {
                  setUnlocked(false);
                  sessionStorage.removeItem('ck_admin_unlocked');
                }}
                className="w-9 h-9 rounded-full glass-card flex items-center justify-center text-[#003F2F]"
                title="Verrouiller"
                aria-label="Verrouiller"
              >
                <motion.span
                  whileTap={{ rotate: 16, scale: 0.85 }}
                  transition={SPRING_BOUNCY}
                  className="flex items-center justify-center"
                >
                  <Lock className="w-4 h-4" />
                </motion.span>
              </BouncyButton>
            </div>
          </div>

          {/* 5 Mobile-First Segmented Navigation Tabs (Half inside header card, half floating below) */}
          <div
            data-testid="admin-nav-pill"
            className="col-start-1 row-start-2 row-span-2 relative z-10 mx-3 grid grid-cols-5 gap-1 glass-card p-1.5 rounded-full"
          >
            {(
              [
                ['items', 'Articles', Layers],
                ['categories', 'Catégories', FolderKanban],
                ['orders', 'Commandes', ClipboardList],
                ['loyalty', 'Fidélité', CreditCard],
                ['settings', 'Réglages', Settings],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = tab === key;
              const pendingOrders = key === 'orders' ? orders.filter((o) => o.status === 'pending').length : 0;
              const pendingAlerts = key === 'orders' ? pendingWaiterCalls.length + pendingOrders : 0;
              const activeAnim =
                key === 'items'
                  ? { y: [0, -3, 0], rotate: [-14, 6, 0], scale: [0.85, 1.2, 1] }
                  : key === 'categories'
                  ? { rotate: [-18, 10, 0], scale: [0.85, 1.2, 1] }
                  : key === 'orders'
                  ? { rotate: [-12, 12, -5, 0], y: [0, -2.5, 0], scale: [0.88, 1.2, 1] }
                  : key === 'loyalty'
                  ? { rotate: [16, -8, 0], scale: [0.85, 1.2, 1] }
                  : { rotate: [-90, 0], scale: [0.85, 1.2, 1] };

              return (
                <BouncyButton
                  key={key}
                  onClick={() => {
                    setTab(key);
                    setTabAnimTick((c) => c + 1);
                  }}
                  className={`relative py-2 px-1 rounded-full text-[10px] sm:text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-all ${
                    active
                      ? 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                      : 'text-[#003F2F]/70 hover:text-[#003F2F]'
                  }`}
                >
                  <motion.span
                    key={active ? `${key}-tick-${tabAnimTick}` : key}
                    initial={active ? { scale: 0.76, rotate: key === 'settings' ? -90 : -18 } : false}
                    animate={active ? activeAnim : { scale: 1, rotate: 0, y: 0 }}
                    whileTap={{ scale: 0.8 }}
                    transition={SPRING_BOUNCY}
                    className="flex items-center justify-center shrink-0"
                  >
                    <Icon className="w-4 h-4" />
                  </motion.span>
                  <span className="truncate">{label}</span>
                  {pendingAlerts > 0 && (
                    <motion.span
                      aria-label={`${pendingAlerts} en attente`}
                      animate={{ opacity: [1, 0.12, 1], scale: [1, 1.28, 1] }}
                      transition={{ duration: 1.05, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute top-1 right-1.5 w-2.5 h-2.5 rounded-full bg-[#E11D48] ring-2 ring-[#FAF9F5]"
                    />
                  )}
                </BouncyButton>
              );
            })}
          </div>
        </div>
      </header>

      {bootLoading ? (
        <AdminSkeleton />
      ) : (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 12, filter: 'blur(3px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.14 } }}
              transition={SPRING_SMOOTH}
            >
          {/* TAB 1: ARTICLES (SORTING + HOLD & MOVE DRAG + SLIDE TO DELETE) */}
          {tab === 'items' && (
            <div className="space-y-3.5 max-w-3xl mx-auto">
              {/* Synchronized Morphing Row: Ajouter un article (z-10) + Expanding Search Bar (z-20) */}
              {(() => {
                const isSearchOpen = articleSearchExpanded || Boolean(search.trim());
                return (
                  <div className="relative h-11 w-full rounded-full overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={
                        isSearchOpen
                          ? { opacity: 0, scale: 0.84, x: 46, filter: 'blur(7px)' }
                          : { opacity: 1, scale: 1, x: 0, filter: 'blur(0px)' }
                      }
                      transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
                      style={{ pointerEvents: isSearchOpen ? 'none' : 'auto' }}
                      className="absolute inset-y-0 left-0 right-[52px] z-10 flex"
                    >
                      <BouncyButton
                        onClick={() => {
                          setIsNewItem(true);
                          setEditingItem({
                            categoryId: filterCat !== 'ALL' ? filterCat : sortedCategories[0]?.id || '',
                            name: '',
                            description: '',
                            ingredient: '',
                            price: 5.0,
                            image: '',
                            available: true,
                            isBestseller: false,
                            isNew: true,
                            rating: 4.8,
                            variants: [],
                          });
                        }}
                        className="w-full h-11 px-5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#003F2F]/20 min-w-0"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
                        <span className="truncate">Ajouter un article</span>
                      </BouncyButton>
                    </motion.div>

                    <motion.div
                      initial={false}
                      animate={{ width: isSearchOpen ? '100%' : '44px' }}
                      transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 top-0 h-11 z-20 rounded-full bg-[#FAF9F5] border border-[#003F2F]/20 shadow-sm overflow-hidden flex items-center"
                    >
                      {isSearchOpen ? (
                        <motion.div
                          key="articles-search-expanded"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.22, delay: 0.08 }}
                          className="relative flex items-center w-full h-full"
                        >
                          <motion.span
                            initial={{ rotate: -22, scale: 0.8 }}
                            animate={{ rotate: 0, scale: 1 }}
                            transition={SPRING_BOUNCY}
                            className="absolute left-4 pointer-events-none flex items-center justify-center text-[#003F2F]"
                          >
                            <Search className="w-4 h-4" />
                          </motion.span>
                          <input
                            ref={articleSearchInputRef}
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Rechercher article, prix, ingrédient..."
                            className="w-full h-full bg-transparent pl-10 pr-11 text-sm text-[#003F2F] focus:outline-none"
                          />
                          <BouncyButton
                            type="button"
                            onClick={() => {
                              setSearch('');
                              setArticleSearchExpanded(false);
                            }}
                            className="absolute right-2 w-7 h-7 rounded-full bg-[#003F2F]/8 hover:bg-[#003F2F]/14 flex items-center justify-center text-[#003F2F]"
                            aria-label="Fermer recherche"
                          >
                            <motion.span whileTap={{ rotate: 90 }} transition={SPRING_BOUNCY} className="flex">
                              <X className="w-3.5 h-3.5" />
                            </motion.span>
                          </BouncyButton>
                        </motion.div>
                      ) : (
                        <BouncyButton
                          type="button"
                          onClick={() => {
                            setArticleSearchExpanded(true);
                            setTimeout(() => articleSearchInputRef.current?.focus(), 60);
                          }}
                          aria-label="Rechercher un article"
                          className="w-11 h-11 rounded-full text-[#003F2F] flex items-center justify-center shrink-0"
                        >
                          <motion.span
                            whileHover={{ scale: 1.16, rotate: -10 }}
                            whileTap={{ scale: 0.85, rotate: 14 }}
                            transition={SPRING_BOUNCY}
                            className="flex items-center justify-center"
                          >
                            <Search className="w-4.5 h-4.5" />
                          </motion.span>
                        </BouncyButton>
                      )}
                    </motion.div>
                  </div>
                );
              })()}

              {/* Compact Structured Tri & Filtres Toggle Button */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <BouncyButton
                    type="button"
                    onClick={() => setShowArticleFilters((v) => !v)}
                    aria-expanded={showArticleFilters}
                    aria-label="Tri et filtres"
                    className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-2 border transition-colors ${
                      showArticleFilters ||
                      itemSort !== 'manual' ||
                      filterCat !== 'ALL' ||
                      stockFilter !== 'all'
                        ? 'bg-[#003F2F] text-[#DFAF71] border-[#003F2F]'
                        : 'glass-card text-[#003F2F] border-[#003F2F]/18'
                    }`}
                  >
                    <motion.span
                      animate={showArticleFilters ? { rotate: 180 } : { rotate: 0 }}
                      transition={SPRING_BOUNCY}
                      className="inline-flex shrink-0"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </motion.span>
                    <span>Tri & Filtres</span>
                    <span className="opacity-75 font-semibold truncate max-w-[140px]">
                      ·{' '}
                      {itemSort === 'manual'
                        ? 'Manuel'
                        : itemSort === 'created-desc'
                        ? 'Récents'
                        : itemSort === 'edited-desc'
                        ? 'Modifiés'
                        : itemSort === 'name-asc'
                        ? 'A–Z'
                        : 'Prix'}
                      {filterCat !== 'ALL'
                        ? ` · ${prettifyCategoryName(catNameMap.get(filterCat) || '')}`
                        : ''}
                    </span>
                    <motion.span
                      animate={{ rotate: showArticleFilters ? 180 : 0 }}
                      transition={SPRING_BOUNCY}
                      className="inline-flex shrink-0"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </motion.span>
                  </BouncyButton>

                  <span className="px-3 py-1.5 rounded-full glass-card border border-[#003F2F]/12 text-[11px] font-bold text-[#003F2F] shrink-0">
                    <RollingNumber value={filteredItems.length} /> / {optItems.length}
                  </span>
                </div>

                <AnimatePresence initial={false}>
                  {showArticleFilters && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, height: 'auto', filter: 'blur(0px)' }}
                      exit={{ opacity: 0, height: 0, filter: 'blur(4px)' }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="glass-card rounded-[24px] p-3 border border-[#003F2F]/12 space-y-2">
                        {/* Sub-Group 1: Trier par */}
                        <div className="rounded-[18px] bg-white/65 border border-[#003F2F]/10 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setOpenFilterGroup((g) => (g === 'sort' ? null : 'sort'))}
                            aria-expanded={openFilterGroup === 'sort'}
                            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#003F2F]">
                              <motion.span
                                animate={openFilterGroup === 'sort' ? { rotate: [0, -14, 10, 0], scale: 1.15 } : { rotate: 0, scale: 1 }}
                                transition={SPRING_BOUNCY}
                                className="text-[#BC7E34] inline-flex"
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </motion.span>
                              <span>Trier par</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#BC7E34]">
                              <span>
                                {itemSort === 'manual'
                                  ? 'Ordre manuel'
                                  : itemSort === 'created-desc'
                                  ? 'Créés récents'
                                  : itemSort === 'edited-desc'
                                  ? 'Modifiés récents'
                                  : itemSort === 'name-asc'
                                  ? 'A – Z'
                                  : 'Prix'}
                              </span>
                              <motion.span animate={{ rotate: openFilterGroup === 'sort' ? 180 : 0 }} transition={SPRING_BOUNCY} className="inline-flex">
                                <ChevronDown className="w-3.5 h-3.5" />
                              </motion.span>
                            </span>
                          </button>

                          <AnimatePresence initial={false}>
                            {openFilterGroup === 'sort' && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <motion.div
                                  initial="hidden"
                                  animate="show"
                                  exit="hidden"
                                  variants={{
                                    hidden: {},
                                    show: { transition: { staggerChildren: 0.045 } },
                                  }}
                                  className="flex flex-wrap gap-1.5 px-3 pb-3 pt-1"
                                >
                                  {(
                                    [
                                      ['manual', 'Ordre manuel'],
                                      ['created-desc', 'Créés récents'],
                                      ['edited-desc', 'Modifiés récents'],
                                      ['name-asc', 'A – Z'],
                                      ['price-asc', 'Prix'],
                                    ] as [ItemSortMode, string][]
                                  ).map(([mode, label]) => (
                                    <motion.div
                                      key={mode}
                                      variants={{
                                        hidden: { opacity: 0, y: 6, scale: 0.9, filter: 'blur(6px)' },
                                        show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
                                      }}
                                      transition={SPRING_BOUNCY}
                                    >
                                      <BouncyButton
                                        onClick={() => setItemSort(mode)}
                                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
                                          itemSort === mode
                                            ? 'bg-[#003F2F] text-[#DFAF71] shadow-xs'
                                            : 'bg-white border border-[#003F2F]/12 text-[#66706B] hover:text-[#003F2F]'
                                        }`}
                                      >
                                        {label}
                                      </BouncyButton>
                                    </motion.div>
                                  ))}
                                </motion.div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Sub-Group 2: Catégorie */}
                        <div className="rounded-[18px] bg-white/65 border border-[#003F2F]/10 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setOpenFilterGroup((g) => (g === 'cat' ? null : 'cat'))}
                            aria-expanded={openFilterGroup === 'cat'}
                            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#003F2F]">
                              <motion.span
                                animate={openFilterGroup === 'cat' ? { rotate: [0, 12, -8, 0], scale: 1.15 } : { rotate: 0, scale: 1 }}
                                transition={SPRING_BOUNCY}
                                className="text-[#BC7E34] inline-flex"
                              >
                                <FolderKanban className="w-3.5 h-3.5" />
                              </motion.span>
                              <span>Catégorie</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#BC7E34] min-w-0">
                              <span className="truncate max-w-[140px]">
                                {filterCat === 'ALL'
                                  ? `Toutes (${optItems.length})`
                                  : prettifyCategoryName(catNameMap.get(filterCat) || '')}
                              </span>
                              <motion.span animate={{ rotate: openFilterGroup === 'cat' ? 180 : 0 }} transition={SPRING_BOUNCY} className="inline-flex shrink-0">
                                <ChevronDown className="w-3.5 h-3.5" />
                              </motion.span>
                            </span>
                          </button>

                          <AnimatePresence initial={false}>
                            {openFilterGroup === 'cat' && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <motion.div
                                  initial="hidden"
                                  animate="show"
                                  exit="hidden"
                                  variants={{
                                    hidden: {},
                                    show: { transition: { staggerChildren: 0.035 } },
                                  }}
                                  className="flex flex-wrap gap-1.5 px-3 pb-3 pt-1"
                                >
                                  <motion.div
                                    variants={{
                                      hidden: { opacity: 0, y: 6, scale: 0.9, filter: 'blur(6px)' },
                                      show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
                                    }}
                                    transition={SPRING_BOUNCY}
                                  >
                                    <BouncyButton
                                      onClick={() => setFilterCat('ALL')}
                                      className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                                        filterCat === 'ALL'
                                          ? 'bg-[#003F2F] text-[#DFAF71]'
                                          : 'bg-white border border-[#003F2F]/12 text-[#003F2F]'
                                      }`}
                                    >
                                      Toutes ({optItems.length})
                                    </BouncyButton>
                                  </motion.div>
                                  {sortedCategories.map((c) => (
                                    <motion.div
                                      key={c.id}
                                      variants={{
                                        hidden: { opacity: 0, y: 6, scale: 0.9, filter: 'blur(6px)' },
                                        show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
                                      }}
                                      transition={SPRING_BOUNCY}
                                    >
                                      <BouncyButton
                                        onClick={() => setFilterCat(c.id)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                                          filterCat === c.id
                                            ? 'bg-[#003F2F] text-[#DFAF71]'
                                            : 'bg-white border border-[#003F2F]/12 text-[#003F2F]'
                                        }`}
                                      >
                                        {prettifyCategoryName(c.name)} (
                                        {optItems.filter((i) => i.categoryId === c.id).length})
                                      </BouncyButton>
                                    </motion.div>
                                  ))}
                                </motion.div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Sub-Group 3: Disponibilité */}
                        <div className="rounded-[18px] bg-white/65 border border-[#003F2F]/10 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setOpenFilterGroup((g) => (g === 'stock' ? null : 'stock'))}
                            aria-expanded={openFilterGroup === 'stock'}
                            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#003F2F]">
                              <motion.span
                                animate={openFilterGroup === 'stock' ? { rotate: [0, 20, -10, 0], scale: 1.18 } : { rotate: 0, scale: 1 }}
                                transition={SPRING_BOUNCY}
                                className="text-[#BC7E34] inline-flex"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                              </motion.span>
                              <span>Disponibilité</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#BC7E34]">
                              <span>
                                {stockFilter === 'all'
                                  ? 'Tous'
                                  : stockFilter === 'bestsellers'
                                  ? 'Top'
                                  : 'Épuisés'}
                              </span>
                              <motion.span animate={{ rotate: openFilterGroup === 'stock' ? 180 : 0 }} transition={SPRING_BOUNCY} className="inline-flex">
                                <ChevronDown className="w-3.5 h-3.5" />
                              </motion.span>
                            </span>
                          </button>

                          <AnimatePresence initial={false}>
                            {openFilterGroup === 'stock' && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <motion.div
                                  initial="hidden"
                                  animate="show"
                                  exit="hidden"
                                  variants={{
                                    hidden: {},
                                    show: { transition: { staggerChildren: 0.05 } },
                                  }}
                                  className="flex flex-wrap gap-1.5 px-3 pb-3 pt-1"
                                >
                                  {(
                                    [
                                      ['all', 'Tous'],
                                      ['bestsellers', 'Top'],
                                      ['unavailable', 'Épuisés'],
                                    ] as const
                                  ).map(([sKey, sLabel]) => (
                                    <motion.div
                                      key={sKey}
                                      variants={{
                                        hidden: { opacity: 0, y: 6, scale: 0.9, filter: 'blur(6px)' },
                                        show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
                                      }}
                                      transition={SPRING_BOUNCY}
                                    >
                                      <BouncyButton
                                        onClick={() => setStockFilter(sKey)}
                                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold ${
                                          stockFilter === sKey
                                            ? 'bg-[#DFAF71] text-[#003F2F]'
                                            : 'bg-white border border-[#003F2F]/12 text-[#66706B]'
                                        }`}
                                      >
                                        {sLabel}
                                      </BouncyButton>
                                    </motion.div>
                                  ))}
                                </motion.div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <BulkSelectionBar
                totalCount={filteredItems.length}
                selectedCount={filteredItems.filter((it) => selectedItemIds.has(it.id)).length}
                allSelected={
                  filteredItems.length > 0 &&
                  filteredItems.every((it) => selectedItemIds.has(it.id))
                }
                onToggleAll={() => {
                  const allChecked = filteredItems.every((it) => selectedItemIds.has(it.id));
                  setSelectedItemIds((prev) => {
                    const next = new Set(prev);
                    filteredItems.forEach((it) => {
                      if (allChecked) next.delete(it.id);
                      else next.add(it.id);
                    });
                    return next;
                  });
                }}
                onClear={() => setSelectedItemIds(new Set())}
                onDeleteSelected={() =>
                  setConfirmBulkDelete({
                    kind: 'items',
                    ids: filteredItems
                      .filter((it) => selectedItemIds.has(it.id))
                      .map((it) => it.id),
                    title: 'Supprimer articles cochés',
                  })
                }
                entityPlural="articles"
                testId="items-bulk-bar"
              />

              {/* Articles List (Hold-and-Move Reorder OR Filtered View, Swipe Left -> Confirm Delete) */}
              {canDragReorder ? (
                <Reorder.Group
                  axis="y"
                  values={filteredItems}
                  onReorder={handleDragReorder}
                  className="space-y-2.5 pl-0 list-none m-0"
                >
                  <AnimatePresence initial={false}>
                    {filteredItems.map((item) => (
                      <SortableArticleRow
                        key={item.id}
                        item={item}
                        catName={catNameMap.get(item.categoryId) || 'Sans cat.'}
                        currency={store.currency}
                        canDragReorder
                        sortMode={itemSort}
                        selected={selectedItemIds.has(item.id)}
                        onToggleSelect={() => toggleSelectionId(setSelectedItemIds, item.id)}
                        isMenuOpen={articleMenuItem?.id === item.id}
                        isAnyOtherDragging={Boolean(
                          draggingArticleId && draggingArticleId !== item.id
                        )}
                        onDragStateChange={(drag) =>
                          setDraggingArticleId(drag ? item.id : null)
                        }
                        onToggleAvailable={handleToggleAvailable}
                        onOpenOptions={(it) =>
                          setArticleMenuItem((prev) => (prev?.id === it.id ? null : it))
                        }
                        onCloseMenu={() => setArticleMenuItem(null)}
                        onToggleBestseller={handleToggleBestseller}
                        onDuplicate={handleDuplicateItem}
                        onEdit={(it) => {
                          setIsNewItem(false);
                          setEditingItem({ ...it });
                        }}
                        onRequestDelete={(it) => setConfirmSingleDelete({ kind: 'item', item: it })}
                      />
                    ))}
                  </AnimatePresence>
                </Reorder.Group>
              ) : (
                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {filteredItems.map((item) => (
                      <ArticlePopoverRow
                        key={item.id}
                        item={item}
                        catName={catNameMap.get(item.categoryId) || 'Sans cat.'}
                        currency={store.currency}
                        canDragReorder={false}
                        sortMode={itemSort}
                        selected={selectedItemIds.has(item.id)}
                        onToggleSelect={() => toggleSelectionId(setSelectedItemIds, item.id)}
                        isMenuOpen={articleMenuItem?.id === item.id}
                        onToggleAvailable={handleToggleAvailable}
                        onOpenOptions={(it) =>
                          setArticleMenuItem((prev) => (prev?.id === it.id ? null : it))
                        }
                        onCloseMenu={() => setArticleMenuItem(null)}
                        onToggleBestseller={handleToggleBestseller}
                        onDuplicate={handleDuplicateItem}
                        onEdit={(it) => {
                          setIsNewItem(false);
                          setEditingItem({ ...it });
                        }}
                        onRequestDelete={(it) => setConfirmSingleDelete({ kind: 'item', item: it })}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#003F2F]">
                  Gestion des Catégories (<RollingNumber value={sortedCategories.length} />)
                </h2>
                <BouncyButton
                  onClick={() => {
                    setIsNewCat(true);
                    setEditingCat({ name: '', image: '', visible: true });
                  }}
                  className="px-4 py-2.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold flex items-center gap-1.5 shadow-md shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Nouvelle catégorie
                </BouncyButton>
              </div>

              <BulkSelectionBar
                totalCount={sortedCategories.length}
                selectedCount={
                  sortedCategories.filter((c) => selectedCategoryIds.has(c.id)).length
                }
                allSelected={
                  sortedCategories.length > 0 &&
                  sortedCategories.every((c) => selectedCategoryIds.has(c.id))
                }
                onToggleAll={() => {
                  const allChecked = sortedCategories.every((c) =>
                    selectedCategoryIds.has(c.id)
                  );
                  setSelectedCategoryIds(
                    allChecked ? new Set() : new Set(sortedCategories.map((c) => c.id))
                  );
                }}
                onClear={() => setSelectedCategoryIds(new Set())}
                onDeleteSelected={() =>
                  setConfirmBulkDelete({
                    kind: 'categories',
                    ids: sortedCategories
                      .filter((c) => selectedCategoryIds.has(c.id))
                      .map((c) => c.id),
                    title: 'Supprimer catégories cochées',
                  })
                }
                entityPlural="catégories"
                testId="categories-bulk-bar"
              />

              <Reorder.Group
                axis="y"
                values={sortedCategories}
                onReorder={handleDragReorderCategories}
                className="space-y-2.5 pl-0 list-none m-0"
              >
                <AnimatePresence initial={false}>
                  {sortedCategories.map((cat) => (
                    <SortableCategoryRow
                      key={cat.id}
                      cat={cat}
                      count={optItems.filter((i) => i.categoryId === cat.id).length}
                      selected={selectedCategoryIds.has(cat.id)}
                      onToggleSelect={() => toggleSelectionId(setSelectedCategoryIds, cat.id)}
                      isMenuOpen={catMenuCat?.id === cat.id}
                      isAnyOtherDragging={Boolean(
                        draggingCategoryId && draggingCategoryId !== cat.id
                      )}
                      onDragStateChange={(drag) =>
                        setDraggingCategoryId(drag ? cat.id : null)
                      }
                      onToggleVisible={handleToggleCatVisible}
                      onOpenOptions={(c) =>
                        setCatMenuCat((prev) => (prev?.id === c.id ? null : c))
                      }
                      onCloseMenu={() => setCatMenuCat(null)}
                      onMoveCategory={handleMoveCategory}
                      onDeleteCategory={handleDeleteCategory}
                      onEdit={(c) => {
                        setIsNewCat(false);
                        setEditingCat({ ...c });
                      }}
                    />
                  ))}
                </AnimatePresence>
              </Reorder.Group>
            </div>
          )}

          {/* TAB 3: LIVE DINE-IN ORDERS + WAITER CALLS */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#003F2F] min-w-0 truncate">
                  Service en Salle &amp; Commandes (<RollingNumber value={orders.length} />)
                </h2>
                <BouncyButton
                  onClick={() => loadOrders(false)}
                  aria-label="Actualiser"
                  title="Actualiser"
                  className="w-10 h-10 rounded-full glass-card border border-[#003F2F]/18 text-[#003F2F] flex items-center justify-center shrink-0 ml-auto"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingOrders ? 'animate-spin' : ''}`} />
                </BouncyButton>
              </div>

              {loadingOrders && orders.length === 0 && waiterCalls.length === 0 ? (
                <AdminSkeleton />
              ) : (
                <>
                  {(() => {
                    const activeCalls = waiterCalls.filter((c) => c.status !== 'resolved');
                    const resolvedCalls = waiterCalls.filter((c) => c.status === 'resolved');
                    const renderCallCard = (call: WaiterCall) => (
                      <SwipeLeftDeleteSurface
                        key={call.id}
                        roundedClass="rounded-full"
                        onSwipeDelete={() => handleDeleteWaiterCall(call)}
                        surfaceClass={`px-4 py-2.5 border flex items-center justify-between gap-2 shadow-xs ${
                          call.status === 'pending'
                            ? 'bg-white border-[#6A1413]/22'
                            : call.status === 'acknowledged'
                            ? 'bg-[#FFFDF9] border-[#BC7E34]/25'
                            : 'bg-[#FAF9F5] border-[#003F2F]/12'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0 pl-1">
                          <div className="text-xs font-extrabold text-[#003F2F] truncate">
                            Table {call.tableNumber} · {call.reason}
                          </div>
                          {call.note && (
                            <div className="text-[11px] text-[#6A1413] italic truncate">« {call.note} »</div>
                          )}
                          <div className="text-[10px] text-[#66706B]">
                            {new Date(call.createdAt).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            ·{' '}
                            {call.status === 'acknowledged'
                              ? 'Pris en charge'
                              : call.status === 'resolved'
                              ? 'Résolu'
                              : 'Sonnerie active'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {call.status !== 'resolved' && (
                            <BouncyButton
                              onClick={() => handleWaiterStatus(call, 'resolved')}
                              className="px-2.5 py-1 rounded-full bg-[#003F2F] text-white text-[10px] font-bold flex items-center gap-1"
                            >
                              <Check className="w-3 h-3 text-white" />
                              Traité
                            </BouncyButton>
                          )}
                          <BouncyButton
                            onClick={() => handleDeleteWaiterCall(call)}
                            className="w-7 h-7 rounded-full bg-[#6A1413]/10 text-[#6A1413] flex items-center justify-center"
                            aria-label="Supprimer appel"
                          >
                            <AnimatedTrashIcon className="w-3 h-3" />
                          </BouncyButton>
                        </div>
                      </SwipeLeftDeleteSurface>
                    );

                    return (
                      <>
                        {activeCalls.length > 0 && (
                          <div className="space-y-2.5">
                            <h3 className="text-base font-bold text-[#003F2F] pt-1">
                              Appels Serveurs en Direct
                            </h3>
                            <div className="glass-card rounded-[26px] p-4 space-y-3 border border-[#003F2F]/12">
                              <div className="flex items-center gap-2 text-sm font-extrabold text-[#6A1413]">
                                <BellRing className="w-4 h-4 animate-bounce" />
                                Appels en Salle Actifs ({activeCalls.length})
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <AnimatePresence initial={false}>
                                  {activeCalls.map(renderCallCard)}
                                </AnimatePresence>
                              </div>
                            </div>
                          </div>
                        )}

                        {resolvedCalls.length > 0 && (
                          <div className="space-y-2.5">
                            <h3 className="text-base font-bold text-[#003F2F] pt-2">
                              Historique des Appels
                            </h3>
                            <AdminSectionToggleCard
                              open={showResolvedWaiters}
                              onToggle={() => setShowResolvedWaiters((v) => !v)}
                              icon={<Bell className="w-4 h-4" />}
                              title={`Historique Appels Résolus (${resolvedCalls.length})`}
                              subtitle="Touchez pour consulter ou vider"
                            >
                              <div className="flex items-center justify-end">
                                <BouncyButton
                                  type="button"
                                  onClick={() =>
                                    setConfirmBulkDelete({
                                      kind: 'resolvedCalls',
                                      ids: resolvedCalls.map((c) => c.id),
                                      title: 'Historique d’appels résolus',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-full bg-[#6A1413]/10 text-[#6A1413] text-[11px] font-extrabold flex items-center gap-1.5"
                                >
                                  <AnimatedTrashIcon className="w-3.5 h-3.5" />
                                  Tout effacer ({resolvedCalls.length})
                                </BouncyButton>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <AnimatePresence initial={false}>
                                  {resolvedCalls.map(renderCallCard)}
                                </AnimatePresence>
                              </div>
                            </AdminSectionToggleCard>
                          </div>
                        )}
                      </>
                    );
                  })()}

                  <h3 className="text-base font-bold text-[#003F2F] pt-2">
                    Commandes en Cours
                  </h3>

                  {orders.length === 0 ? (
                    <div className="glass-card rounded-[26px] p-10 text-center space-y-2">
                      <ClipboardList className="w-8 h-8 mx-auto text-[#BC7E34]" />
                      <p className="text-sm font-bold text-[#003F2F]">
                        Aucune commande enregistrée pour ce service
                      </p>
                      <p className="text-xs text-[#66706B]">
                        Dès qu’un client valide son panier sur sa table, son ticket apparaît ici en direct.
                      </p>
                    </div>
                  ) : (
                    <>
                      <BulkSelectionBar
                        totalCount={orders.length}
                        selectedCount={
                          orders.filter((o) => selectedOrderIds.has(o.id)).length
                        }
                        allSelected={
                          orders.length > 0 &&
                          orders.every((o) => selectedOrderIds.has(o.id))
                        }
                        onToggleAll={() => {
                          const allChecked = orders.every((o) => selectedOrderIds.has(o.id));
                          setSelectedOrderIds(
                            allChecked ? new Set() : new Set(orders.map((o) => o.id))
                          );
                        }}
                        onClear={() => setSelectedOrderIds(new Set())}
                        statusActions={[
                          {
                            label: 'Reçue',
                            onClick: () =>
                              handleBulkOrderStatus(
                                orders.filter((o) => selectedOrderIds.has(o.id)).map((o) => o.id),
                                'pending'
                              ),
                          },
                          {
                            label: 'En prép.',
                            onClick: () =>
                              handleBulkOrderStatus(
                                orders.filter((o) => selectedOrderIds.has(o.id)).map((o) => o.id),
                                'preparing'
                              ),
                          },
                          {
                            label: 'Servie',
                            tone: 'served',
                            onClick: () =>
                              handleBulkOrderStatus(
                                orders.filter((o) => selectedOrderIds.has(o.id)).map((o) => o.id),
                                'served'
                              ),
                          },
                        ]}
                        onDeleteSelected={() =>
                          setConfirmBulkDelete({
                            kind: 'orders',
                            ids: orders
                              .filter((o) => selectedOrderIds.has(o.id))
                              .map((o) => o.id),
                            title: 'Supprimer commandes cochées',
                          })
                        }
                        entityPlural="commandes"
                        testId="orders-bulk-bar"
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <AnimatePresence initial={false}>
                          {orders.map((ord) => {
                            const checked = selectedOrderIds.has(ord.id);
                            return (
                              <SwipeLeftDeleteSurface
                                key={ord.id}
                                testId="order-admin-card"
                                onSwipeDelete={() => setConfirmSingleDelete({ kind: 'order', ord })}
                                surfaceClass={`glass-card bg-[#FAF9F5] p-4 space-y-3 ${
                                  checked ? 'ring-2 ring-[#003F2F]/65 bg-[#F4F7F5]' : ''
                                }`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <RowSelectCheckbox
                                      checked={checked}
                                      onToggle={() => toggleSelectionId(setSelectedOrderIds, ord.id)}
                                      label={`Ticket #${ord.orderNumber}`}
                                    />
                                    <div
                                      data-testid="order-table-lockup"
                                      className="flex items-center gap-2 min-w-0"
                                    >
                                      <span className="text-[40px] font-bold tracking-tighter text-[#003F2F] leading-none shrink-0">
                                        {ord.serviceMode === 'counter' ? 'C·P' : ord.tableNumber}
                                      </span>
                                      <span
                                        data-testid="order-vertical-pill"
                                        className="inline-flex items-center justify-center rounded-full bg-[#DFAF71] text-[#003F2F] text-[9px] font-bold uppercase tracking-wider px-1.5 py-2 shadow-sm shrink-0"
                                        style={{
                                          writingMode: 'vertical-rl',
                                          transform: 'rotate(180deg)',
                                        }}
                                      >
                                        {ord.serviceMode === 'counter' ? 'COMPTOIR' : 'TABLE'}
                                      </span>
                                      <div className="min-w-0 ps-0.5 leading-[1.04]">
                                        <span className="block text-[15px] font-bold tracking-tight text-[#003F2F] truncate">
                                          Ticket #{ord.orderNumber}
                                        </span>
                                        <span className="block text-[12px] font-normal text-[#3D5A40]/85 leading-[1.14] -mt-0.5 truncate">
                                          {new Date(ord.createdAt).toLocaleString('fr-FR', {
                                            day: '2-digit',
                                            month: '2-digit',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                          })}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-lg font-extrabold text-[#003F2F] shrink-0 pt-1">
                                    {formatDT(ord.total, store.currency)}
                                  </span>
                                </div>

                                <div className="space-y-2.5 text-xs text-[#003F2F]/90 bg-[#003F2F]/4 rounded-2xl p-3">
                                  {ord.items.map((it, idx) => {
                                    const menuMatch = optItems.find((m) => m.id === it.itemId);
                                    const itemImg = it.image || menuMatch?.image || null;
                                    const qty = Math.max(1, Number(it.quantity || 1));
                                    const extrasSum = Array.isArray(it.extras)
                                      ? it.extras.reduce((s, ex) => s + (Number(ex?.price) || 0), 0)
                                      : 0;
                                    const baseVal = Number(
                                      it.basePrice ??
                                        menuMatch?.price ??
                                        (it as unknown as { unitPrice?: number }).unitPrice ??
                                        0
                                    );
                                    const unitPrice = baseVal + (Number(it.variantDelta) || 0) + extrasSum;
                                    const lineTotal = unitPrice * qty;
                                    return (
                                      <div
                                        key={it.cartKey || `${ord.id}-${idx}`}
                                        data-testid="order-item-row"
                                        className="flex items-center justify-between gap-2.5"
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                          <div
                                            data-testid="order-item-circles"
                                            className="flex items-center -space-x-2.5 shrink-0"
                                          >
                                            <div
                                              className="w-8 h-8 rounded-full border-2 border-[#F6F5F0] overflow-hidden shadow-xs bg-[#EADFD0] relative"
                                              style={{ zIndex: 10 }}
                                            >
                                              <ShimmerImage
                                                src={itemImg}
                                                alt={it.name}
                                                wrapperClassName="w-full h-full"
                                                className="w-full h-full object-cover"
                                                placeholderContent={
                                                  <span className="text-[10px] font-bold text-[#003F2F]/75">
                                                    {it.name.slice(0, 2).toUpperCase()}
                                                  </span>
                                                }
                                              />
                                            </div>
                                            {qty > 1 && (
                                              <div
                                                data-testid="order-item-qty-circle"
                                                className="w-8 h-8 rounded-full border-2 border-[#F6F5F0] bg-[#003F2F] text-[#DFAF71] flex items-center justify-center text-[10px] font-extrabold shadow-sm relative"
                                                style={{ zIndex: 20 }}
                                              >
                                                ×{qty}
                                              </div>
                                            )}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <span className="font-semibold text-[#003F2F] block truncate leading-tight">
                                              {it.name}
                                              {it.variantLabel ? ` · ${it.variantLabel}` : ''}
                                            </span>
                                            <span
                                              data-testid="order-item-subtext"
                                              className="text-[11px] font-medium text-[#66706B] flex flex-wrap items-center gap-1 mt-0.5 leading-tight"
                                            >
                                              <span className="font-mono-receipt font-extrabold text-[#BC7E34]">
                                                *{qty}
                                              </span>
                                              <span>·</span>
                                              <span data-testid="order-item-unit-price">
                                                {formatDT(unitPrice, store.currency)}
                                              </span>
                                              {it.sugarLevel && (
                                                <span className="text-[#66706B]/85">
                                                  · {it.sugarLevel}
                                                </span>
                                              )}
                                              {Array.isArray(it.extras) && it.extras.length > 0 && (
                                                <span className="truncate text-[#66706B]/85">
                                                  · +{it.extras.map((e) => e.name).join(', ')}
                                                </span>
                                              )}
                                            </span>
                                          </div>
                                        </div>
                                        <span
                                          data-testid="order-item-line-price"
                                          className="font-mono-receipt text-xs font-extrabold text-[#003F2F] shrink-0"
                                        >
                                          {formatDT(lineTotal, store.currency)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                  {ord.note && (
                                    <div className="pt-1 text-[11px] italic text-[#6A1413]">
                                      Note : {ord.note}
                                    </div>
                                  )}
                                </div>

                                <div className="grid grid-cols-3 gap-2 pt-1">
                                  {(
                                    [
                                      ['pending', 'Reçue'],
                                      ['preparing', 'En prép.'],
                                      ['served', 'Servie'],
                                    ] as const
                                  ).map(([st, label]) => (
                                    <BouncyButton
                                      key={st}
                                      onClick={() => handleOrderStatus(ord, st)}
                                      className={`py-2 px-2.5 rounded-full text-xs font-bold transition-colors ${
                                        ord.status === st
                                          ? st === 'served'
                                            ? 'bg-[#61CE70] text-[#003F2F] shadow-sm'
                                            : 'bg-[#003F2F] text-[#DFAF71] shadow-sm'
                                          : 'bg-[#003F2F]/6 text-[#66706B] hover:bg-[#003F2F]/12'
                                      }`}
                                    >
                                      {label}
                                    </BouncyButton>
                                  ))}
                                </div>
                              </SwipeLeftDeleteSurface>
                            );
                          })}
                        </AnimatePresence>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 4: LOYALTY CARDS, FUNNEL & CLIENT ENGAGEMENT */}
          {tab === 'loyalty' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#003F2F] leading-tight min-w-0">
                  Club Fidélité &amp; Clients ({loyaltyMembers.length})
                </h2>
                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  <BouncyButton
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="px-3.5 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-extrabold flex items-center gap-1.5 shadow-md"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Scanner Carte QR
                  </BouncyButton>
                  <BouncyButton
                    onClick={loadLoyalty}
                    aria-label="Actualiser"
                    title="Actualiser"
                    className="w-10 h-10 rounded-full glass-card border border-[#003F2F]/18 text-[#003F2F] flex items-center justify-center shrink-0"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingLoyalty ? 'animate-spin' : ''}`} />
                  </BouncyButton>
                </div>
              </div>

              {loadingLoyalty && loyaltyMembers.length === 0 ? <AdminSkeleton /> : null}

              <h3 className="text-base font-bold text-[#003F2F] pt-1">
                Statistiques du Club
              </h3>

              {/* Crisp 4-KPI Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-[22px] bg-[#003F2F] text-white p-3.5 shadow-sm">
                  <div className="text-[10px] uppercase tracking-wider text-[#DFAF71] font-bold">
                    Engagés (&lt;7j)
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">
                    <RollingNumber value={loyaltySegments.engagedCount} />
                  </div>
                </div>
                <div className="rounded-[22px] bg-[#6A1413] text-white p-3.5 shadow-sm">
                  <div className="text-[10px] uppercase tracking-wider text-[#DFAF71] font-bold">
                    Inactifs / Cold
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">
                    <RollingNumber value={loyaltySegments.coldCount} />
                  </div>
                </div>
                <div className="rounded-[22px] bg-[#DFAF71]/35 text-[#003F2F] p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#BC7E34] font-bold">
                    Proche Cadeau
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">
                    <RollingNumber value={loyaltySegments.nearRewardCount} />
                  </div>
                </div>
                <div className="rounded-[22px] glass-panel border border-[#003F2F]/12 text-[#003F2F] p-3.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#66706B] font-bold">
                    VIP · Push Actif
                  </div>
                  <div className="text-xl font-extrabold mt-0.5">
                    <RollingNumber value={loyaltySegments.vipCount} /> · {pushSubscriberCount}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {/* 1. Membres & Tampons */}
                <h3 className="text-base font-bold text-[#003F2F] pt-2">
                  Membres &amp; Passage en caisse
                </h3>
                <AdminSectionToggleCard
                  open={openLoyaltySection === 'members'}
                  onToggle={() =>
                    setOpenLoyaltySection((cur) => (cur === 'members' ? null : 'members'))
                  }
                  icon={<Users className="w-4 h-4" />}
                  title={`1. Membres & Tampons en Caisse (${loyaltyMembers.length})`}
                  subtitle="Scanner le QR client, ajouter un tampon ou valider un cadeau"
                >
                  <div className="flex items-center gap-2">
                    <div className="relative flex-[4] min-w-0 flex items-center group">
                      <motion.span
                        animate={memberSearch ? { scale: [1, 1.18, 1], rotate: -10 } : { scale: 1, rotate: 0 }}
                        transition={SPRING_BOUNCY}
                        className="absolute left-3.5 pointer-events-none flex items-center justify-center text-[#003F2F]/70"
                      >
                        <Search className="w-4 h-4" />
                      </motion.span>
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Nom, e-mail ou N° carte..."
                        className="w-full h-11 pl-10 pr-8 rounded-full glass-panel border border-[#003F2F]/22 text-sm text-[#003F2F] focus:outline-none focus:border-[#003F2F]/60"
                      />
                      {memberSearch && (
                        <button
                          type="button"
                          onClick={() => setMemberSearch('')}
                          aria-label="Effacer recherche membre"
                          className="absolute right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-[#66706B]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <BouncyButton
                      type="button"
                      onClick={() => setScannerOpen(true)}
                      aria-label="Scanner Carte QR"
                      className="flex-1 min-w-[78px] max-w-[116px] h-11 px-3 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm shrink-0"
                    >
                      <motion.span whileTap={{ scale: 0.85, rotate: 8 }} transition={SPRING_BOUNCY} className="inline-flex shrink-0">
                        <QrCode className="w-4 h-4" />
                      </motion.span>
                      <span className="truncate">Scan QR</span>
                    </BouncyButton>
                  </div>

                  {loyaltyMembers.length === 0 ? (
                    <div className="rounded-[22px] bg-[#003F2F]/[0.03] p-6 text-center text-xs text-[#66706B]">
                      Aucun client inscrit pour le moment. Dès qu’un client se connecte, sa fiche
                      apparaît ici pour tamponner ses visites.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {loyaltyMembers
                        .filter((m) => {
                          const q = memberSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            m.name.toLowerCase().includes(q) ||
                            m.email.toLowerCase().includes(q) ||
                            m.cardNumber.toLowerCase().includes(q)
                          );
                        })
                        .map((m) => (
                          <div
                            key={m.id}
                            className="rounded-[22px] bg-white/85 border border-[#003F2F]/12 p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold text-[#003F2F] truncate">
                                  {m.name}
                                </h3>
                                <p className="text-[11px] text-[#66706B] truncate">{m.email}</p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-bold">
                                  <span className="px-2 py-0.5 rounded-full bg-[#003F2F]/8 text-[#003F2F] font-mono-receipt">
                                    {m.cardNumber}
                                  </span>
                                  {m.birthday && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#6A1413]/10 text-[#6A1413] inline-flex items-center gap-1">
                                      <Cake className="w-3 h-3" />
                                      {m.birthday}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-lg font-extrabold text-[#003F2F]">
                                  {m.points} pts
                                </div>
                                <div className="text-[11px] font-bold text-[#BC7E34]">
                                  {m.stamps}/{loyaltyCfg.stampsRequired} tampons
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5 pt-1">
                              <BouncyButton
                                onClick={() => {
                                  const prevMembers = loyaltyMembers;
                                  runOptimistic({
                                    apply: () =>
                                      setLoyaltyMembers((cur) =>
                                        cur.map((x) => {
                                          if (x.id !== m.id) return x;
                                          const nextSt = (x.stamps || 0) + 1;
                                          const req = loyaltyCfg.stampsRequired || 10;
                                          return {
                                            ...x,
                                            points: (x.points || 0) + 25,
                                            stamps: nextSt % req,
                                            freeRewardsAvailable:
                                              (x.freeRewardsAvailable || 0) +
                                              (nextSt >= req ? 1 : 0),
                                          };
                                        })
                                      ),
                                    rollback: () => setLoyaltyMembers(prevMembers),
                                    work: () =>
                                      api.awardLoyaltyStamp({
                                        memberId: m.id,
                                        addStamps: 1,
                                        addPoints: 25,
                                      }),
                                    okMsg: `+1 tampon ajouté pour ${m.name}`,
                                    errPrefix: `Tampon ${m.name}`,
                                  });
                                }}
                                className="flex-1 py-2 px-3 rounded-full bg-[#003F2F] text-[#DFAF71] text-[11px] font-bold"
                              >
                                +1 Tampon (+25 pts)
                              </BouncyButton>

                              {(m.freeRewardsAvailable || 0) > 0 && (
                                <BouncyButton
                                  onClick={() => {
                                    const prevMembers = loyaltyMembers;
                                    runOptimistic({
                                      apply: () =>
                                        setLoyaltyMembers((cur) =>
                                          cur.map((x) =>
                                            x.id === m.id
                                              ? {
                                                  ...x,
                                                  freeRewardsAvailable: Math.max(
                                                    0,
                                                    (x.freeRewardsAvailable || 0) - 1
                                                  ),
                                                }
                                              : x
                                          )
                                        ),
                                      rollback: () => setLoyaltyMembers(prevMembers),
                                      work: () =>
                                        api.awardLoyaltyStamp({
                                          memberId: m.id,
                                          redeemFreeReward: true,
                                        }),
                                      okMsg: `Récompense validée pour ${m.name}`,
                                      errPrefix: `Cadeau ${m.name}`,
                                    });
                                  }}
                                  className="py-2 px-3 rounded-full bg-[#61CE70] text-[#003F2F] text-[11px] font-bold inline-flex items-center gap-1"
                                >
                                  <Gift className="w-3.5 h-3.5" />
                                  Utiliser cadeau ({m.freeRewardsAvailable})
                                </BouncyButton>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </AdminSectionToggleCard>

                {/* 2. Funnel de Rétention & Diagnostic E-mail / Push */}
                <h3 className="text-base font-bold text-[#003F2F] pt-2">
                  Funnel &amp; Canaux d’envoi
                </h3>
                <AdminSectionToggleCard
                  open={openLoyaltySection === 'funnel'}
                  onToggle={() =>
                    setOpenLoyaltySection((cur) => (cur === 'funnel' ? null : 'funnel'))
                  }
                  icon={<Sparkles className="w-4 h-4" />}
                  title="2. Funnel de Rétention & Test E-mail"
                  subtitle="E-mails programmés multi-scénarios, Proximité GPS & Test"
                  badge={
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        emailStatus.configured
                          ? 'bg-[#61CE70]/25 text-[#003F2F]'
                          : 'bg-[#DFAF71]/30 text-[#003F2F]'
                      }`}
                    >
                      {emailStatus.configured ? emailStatus.provider.toUpperCase() : 'Push'}
                    </span>
                  }
                >
                  <div className="space-y-3" data-testid="admin-funnel-33-panel">
                    <div className="rounded-2xl bg-[#003F2F]/[0.04] border border-[#003F2F]/10 p-3 text-[11px] text-[#003F2F]/85 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#003F2F]">
                          Funnel Complet ({campaignTemplates.length || 33} E-mails · 5 Zones GPS) :
                        </span>
                        <span className="text-[10px] font-semibold text-[#66706B]">
                          Kairouan Kasbah · {Number(storeDraft.latitude || 35.6793375).toFixed(4)},{' '}
                          {Number(storeDraft.longitude || 10.0997969).toFixed(4)}
                        </span>
                      </div>

                      {/* Phase filter bar */}
                      <div className="flex flex-wrap gap-1">
                        {[
                          'TOUTES',
                          'Acquisition',
                          'Welcome',
                          'Transactionnels',
                          'Abandon',
                          'Post-achat',
                          'Fidélité',
                          'Campagnes',
                          'Géolocalisation',
                          'Rétention',
                        ].map((phase) => (
                          <button
                            key={phase}
                            type="button"
                            onClick={() => setSelectedCampaignPhase(phase)}
                            className={`px-2 py-1 rounded-full text-[9px] font-bold transition-all cursor-pointer ${
                              selectedCampaignPhase === phase
                                ? 'bg-[#BC7E34] text-white'
                                : 'bg-white/75 text-[#003F2F]/75 border border-[#003F2F]/10'
                            }`}
                          >
                            {phase}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                        <button
                          type="button"
                          onClick={() => setSelectedTemplateKey('auto')}
                          className={`px-2.5 py-1.5 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                            selectedTemplateKey === 'auto'
                              ? 'bg-[#003F2F] text-[#DFAF71] shadow-xs'
                              : 'bg-white/90 text-[#003F2F] border border-[#003F2F]/15'
                          }`}
                        >
                          Auto Smart (Rotation 33 flux)
                        </button>
                        {campaignTemplates
                          .filter(
                            (tpl) =>
                              selectedCampaignPhase === 'TOUTES' ||
                              tpl.phase === selectedCampaignPhase
                          )
                          .map((tpl) => (
                            <button
                              key={tpl.key}
                              type="button"
                              data-testid="funnel-template-pill"
                              onClick={() => setSelectedTemplateKey(tpl.key)}
                              title={`${tpl.phase || ''} · ${tpl.cadence}`}
                              className={`px-2.5 py-1.5 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                                selectedTemplateKey === tpl.key
                                  ? 'bg-[#003F2F] text-[#DFAF71] shadow-xs'
                                  : 'bg-white/90 text-[#003F2F] border border-[#003F2F]/15'
                              }`}
                            >
                              {tpl.label}
                            </button>
                          ))}
                      </div>

                      {selectedTemplateKey !== 'auto' && (() => {
                        const sel = campaignTemplates.find((t) => t.key === selectedTemplateKey);
                        if (!sel) return null;
                        return (
                          <div className="rounded-xl bg-white/80 px-2.5 py-1.5 text-[10px] flex flex-wrap items-center justify-between gap-2 text-[#003F2F]">
                            <span className="font-bold">
                              {sel.phase} · {sel.badge}
                            </span>
                            <span className="text-[#66706B]">Déclencheur : {sel.cadence}</span>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <BouncyButton
                        onClick={async () => {
                          if (runningCampaigns) return;
                          setRunningCampaigns(true);
                          try {
                            const res = await api.runRetentionCampaigns(true, {
                              templateKey: selectedTemplateKey,
                            });
                            await loadLoyalty();
                            showToast(
                              `Campagne (${selectedTemplateKey}) : ${res.notificationsCreated} alertes · ${res.pushSent} push · ${res.emailsSent} e-mails`
                            );
                          } catch (err) {
                            showFailure(err instanceof Error ? err.message : 'Échec campagne auto');
                          } finally {
                            setRunningCampaigns(false);
                          }
                        }}
                        disabled={runningCampaigns}
                        className="py-3 px-3 rounded-full bg-gradient-to-r from-[#003F2F] to-[#1D352B] text-[#DFAF71] font-extrabold text-[11px] shadow-md flex items-center justify-center gap-1.5 disabled:opacity-60 min-w-0"
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {runningCampaigns
                            ? 'Envoi...'
                            : selectedTemplateKey === 'auto'
                            ? 'Lancer Funnel Auto'
                            : campaignTemplates.find((t) => t.key === selectedTemplateKey)?.label ||
                              selectedTemplateKey}
                        </span>
                      </BouncyButton>

                      <BouncyButton
                        type="button"
                        disabled={testingProximity || loyaltyMembers.length === 0}
                        onClick={async () => {
                          const targetMember =
                            loyaltyMembers.find((m) => Boolean(m.email)) || loyaltyMembers[0];
                          if (!targetMember) return;
                          setTestingProximity(true);
                          try {
                            const r = await api.reportMemberProximity({
                              memberId: targetMember.id,
                              lat: Number(storeDraft.latitude || 35.6793375),
                              lng: Number(storeDraft.longitude || 10.0997969),
                              forceTest: true,
                            });
                            await loadLoyalty();
                            showToast(
                              `GPS Zone ${r.zone || 'A'} (${targetMember.name}) : Push ${r.pushSent || 0} · E-mail ${
                                r.emailSent ? 'ENVOYÉ' : 'non'
                              }`
                            );
                          } catch (err) {
                            showFailure(err instanceof Error ? err.message : 'Échec simulation GPS');
                          } finally {
                            setTestingProximity(false);
                          }
                        }}
                        className="py-3 px-3 rounded-full glass-card border border-[#003F2F]/20 text-[#003F2F] font-bold text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-50 min-w-0"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#BC7E34] shrink-0" />
                        <span className="truncate">
                          {testingProximity ? 'GPS...' : 'Proximité GPS (<500m)'}
                        </span>
                      </BouncyButton>
                    </div>

                    {/* 5 Geolocation Zones quick simulation strip */}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {(
                        [
                          { zone: 'geo_zoneA_under500m', dist: 250, label: 'Zone A <500m' },
                          { zone: 'geo_zoneB_500m_2km', dist: 1200, label: 'Zone B 500m–2km' },
                          { zone: 'geo_zoneC_2km_5km', dist: 3400, label: 'Zone C 2–5km' },
                          { zone: 'geo_zone_medina_tourist', dist: 850, label: 'Zone D Médina' },
                          { zone: 'geo_zone_winback_far', dist: 8200, label: 'Zone E >5km' },
                        ] as const
                      ).map((z) => (
                        <button
                          key={z.zone}
                          type="button"
                          disabled={testingProximity || loyaltyMembers.length === 0}
                          onClick={async () => {
                            const targetMember =
                              loyaltyMembers.find((m) => Boolean(m.email)) || loyaltyMembers[0];
                            if (!targetMember) return;
                            setTestingProximity(true);
                            try {
                              const r = await api.reportMemberProximity({
                                memberId: targetMember.id,
                                zoneOverride: z.zone,
                                simulatedDistanceMeters: z.dist,
                                forceTest: true,
                              });
                              await loadLoyalty();
                              showToast(`${z.label} -> ${r.title || r.templateKey}`);
                            } catch (err) {
                              showFailure(err instanceof Error ? err.message : 'Erreur zone GPS');
                            } finally {
                              setTestingProximity(false);
                            }
                          }}
                          className="px-2.5 py-1 rounded-full bg-white/80 text-[10px] font-bold text-[#003F2F] border border-[#003F2F]/12 hover:bg-[#DFAF71]/25 disabled:opacity-45"
                        >
                          {z.label}
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-[#003F2F]/10 space-y-2">
                      <div className="text-[11px] font-bold text-[#003F2F]">
                        Tester E-mail SMTP/Resend & Push (App Fermée)
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="email"
                          value={testEmailAddr}
                          onChange={(e) => setTestEmailAddr(e.target.value)}
                          placeholder="E-mail test (ex: votre@gmail.com)"
                          className="flex-1 min-w-0 px-3.5 py-2 rounded-full glass-panel border border-[#003F2F]/22 text-xs text-[#003F2F]"
                        />
                        <BouncyButton
                          type="button"
                          disabled={testingChannels}
                          onClick={async () => {
                            setTestingChannels(true);
                            setChannelTestSummary(null);
                            try {
                              const r = await api.testLoyaltyChannels({
                                email: testEmailAddr.trim() || undefined,
                                sendEmail: Boolean(testEmailAddr.trim()),
                                sendPush: true,
                              });
                              const summary = `E-mail (${r.email.provider}): ${
                                r.email.sent ? 'ENVOYÉ' : r.email.reason
                              } · Push (${r.push.totalSubscriptions} abonnés): ${r.push.sent} envoyé(s)`;
                              setChannelTestSummary(summary);
                              if (r.email.sent || r.push.sent > 0) {
                                showToast(summary);
                              }
                            } catch (err) {
                              showFailure(err instanceof Error ? err.message : 'Échec test canaux');
                            } finally {
                              setTestingChannels(false);
                            }
                          }}
                          className="px-4 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-xs shrink-0 disabled:opacity-60"
                        >
                          {testingChannels ? 'Test en cours...' : 'Tester E-mail & Push'}
                        </BouncyButton>
                      </div>
                      {channelTestSummary && (
                        <div className="text-[11px] font-semibold px-3 py-2 rounded-xl bg-[#003F2F]/6 text-[#003F2F]">
                          {channelTestSummary}
                        </div>
                      )}
                    </div>
                  </div>
                </AdminSectionToggleCard>

                {/* 3. Diffuser Campagne Ciblée */}
                <h3 className="text-base font-bold text-[#003F2F] pt-2">
                  Campagnes &amp; Notifications
                </h3>
                <AdminSectionToggleCard
                  open={openLoyaltySection === 'campaign'}
                  onToggle={() =>
                    setOpenLoyaltySection((cur) => (cur === 'campaign' ? null : 'campaign'))
                  }
                  icon={<Send className="w-4 h-4" />}
                  title={`3. Diffuser Campagne Ciblée (${loyaltyNotifications.length})`}
                  subtitle="Envoyer un message Push & E-mail à un segment ou membre précis"
                >
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (broadcastSending || !notifTitle.trim() || !notifMessage.trim()) return;
                      setBroadcastSending(true);
                      try {
                        const res = await api.sendLoyaltyNotification({
                          memberId: notifTarget,
                          type: notifType,
                          title: notifTitle,
                          message: notifMessage,
                          sendEmail: sendNotifEmail,
                        });
                        setNotifTitle('');
                        setNotifMessage('');
                        await loadLoyalty();
                        showToast(
                          `Envoyé à ${res.targetedCount ?? 1} client(s) · Push: ${
                            res.pushSentCount ?? 0
                          } · E-mail: ${res.emailSentCount ?? 0}`
                        );
                      } catch (err) {
                        showFailure(err instanceof Error ? err.message : 'Échec envoi campagne');
                      } finally {
                        setBroadcastSending(false);
                      }
                    }}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#003F2F]">Canaux inclus</span>
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#003F2F] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sendNotifEmail}
                          onChange={(e) => setSendNotifEmail(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#003F2F]"
                        />
                        Envoyer E-mail
                      </label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <span className="text-[11px] font-bold text-[#003F2F]/75 px-1">
                          Audience cible
                        </span>
                        <AdminSelect
                          ariaLabel="Audience cible"
                          value={notifTarget}
                          onChange={setNotifTarget}
                          options={[
                            {
                              value: 'all',
                              label: `Tous les membres (${loyaltyMembers.length})`,
                              hint: 'Diffusion globale',
                            },
                            {
                              value: 'engaged',
                              label: `Segment : Engagés (${loyaltySegments.engagedCount})`,
                            },
                            {
                              value: 'cold',
                              label: `Segment : Inactifs Cold (${loyaltySegments.coldCount})`,
                            },
                            {
                              value: 'near_reward',
                              label: `Segment : Proche Cadeau (${loyaltySegments.nearRewardCount})`,
                            },
                            {
                              value: 'vip',
                              label: `Segment : VIP (${loyaltySegments.vipCount})`,
                            },
                            ...loyaltyMembers.map((m) => ({
                              value: m.id,
                              label: m.name,
                              hint: m.email,
                            })),
                          ]}
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[11px] font-bold text-[#003F2F]/75 px-1">
                          Type de campagne
                        </span>
                        <AdminSelect
                          ariaLabel="Type de campagne"
                          value={notifType}
                          onChange={(val) => setNotifType(val as LoyaltyNotification['type'])}
                          options={[
                            { value: 'offer', label: 'Offre Spéciale', hint: 'Promo & nouveauté' },
                            {
                              value: 'streak',
                              label: 'Rappel Visite / Rétention',
                              hint: 'Relance client',
                            },
                            {
                              value: 'stamp',
                              label: 'Mise à jour Fidélité',
                              hint: 'Tampons & points',
                            },
                          ]}
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                      placeholder="Objet (ex: Un Espresso offert aujourd'hui sur votre 2e boisson !)"
                      className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                    />
                    <textarea
                      rows={2}
                      required
                      value={notifMessage}
                      onChange={(e) => setNotifMessage(e.target.value)}
                      placeholder="Message envoyé en Push même app fermée + E-mail marketing Click'airouan..."
                      className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                    />
                    <BouncyButton
                      type="submit"
                      disabled={broadcastSending}
                      className="w-full py-3 rounded-full bg-[#6A1413] text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 disabled:opacity-65 overflow-hidden"
                    >
                      <motion.span
                        animate={
                          broadcastSending
                            ? { x: [0, 8, -4, 0], y: [0, -8, 2, 0], rotate: [0, -18, 0] }
                            : { x: 0, y: 0, rotate: 0 }
                        }
                        whileHover={{ x: 3, y: -2, rotate: -10 }}
                        whileTap={{ x: 6, y: -6, scale: 0.9 }}
                        transition={
                          broadcastSending
                            ? { duration: 0.65, repeat: Infinity, ease: 'easeInOut' }
                            : SPRING_BOUNCY
                        }
                        className="inline-flex shrink-0"
                      >
                        <Send className="w-3.5 h-3.5 text-[#DFAF71]" />
                      </motion.span>
                      <span>
                        {broadcastSending
                          ? 'Diffusion en cours...'
                          : `Diffuser campagne (${loyaltyNotifications.length} envoyées)`}
                      </span>
                    </BouncyButton>
                  </form>
                </AdminSectionToggleCard>

                {/* 4. Règles du Programme Fidélité */}
                <h3 className="text-base font-bold text-[#003F2F] pt-2">
                  Règles du Programme Fidélité
                </h3>
                <AdminSectionToggleCard
                  open={openLoyaltySection === 'rules'}
                  onToggle={() =>
                    setOpenLoyaltySection((cur) => (cur === 'rules' ? null : 'rules'))
                  }
                  icon={<CreditCard className="w-4 h-4" />}
                  title="4. Règles du Programme Fidélité"
                  subtitle={`${loyaltyCfg.pointsPerDt} pts / ${store.currency} · ${loyaltyCfg.stampsRequired} tampons`}
                >
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const prevCfg = loyaltyCfg;
                      const nextCfg = {
                        ...loyaltyCfg,
                        pointsPerDt: Math.max(1, loyaltyCfg.pointsPerDt || 10),
                        stampsRequired: Math.min(10, Math.max(4, loyaltyCfg.stampsRequired || 10)),
                      };
                      setLoyaltyCfg(nextCfg);
                      runOptimistic({
                        apply: () => {},
                        rollback: () => setLoyaltyCfg(prevCfg),
                        work: async () => {
                          const saved = await api.updateLoyaltyConfig(nextCfg);
                          setLoyaltyCfg(saved);
                        },
                        okMsg: 'Règles fidélité enregistrées',
                        errPrefix: 'Règles fidélité',
                        refreshAfter: true,
                      });
                    }}
                    className="space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#003F2F]">Programme actif</span>
                      <label className="flex items-center gap-2 text-xs font-bold text-[#003F2F] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={loyaltyCfg.enabled}
                          onChange={(e) =>
                            setLoyaltyCfg({ ...loyaltyCfg, enabled: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#003F2F]"
                        />
                        Activé
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                        Nom de la carte
                        <input
                          type="text"
                          value={loyaltyCfg.cardTitle}
                          onChange={(e) =>
                            setLoyaltyCfg({ ...loyaltyCfg, cardTitle: e.target.value })
                          }
                          placeholder="Ex: Carte Privilège Click'airouan"
                          className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                        Récompense (10 tampons)
                        <input
                          type="text"
                          value={loyaltyCfg.rewardTitle}
                          onChange={(e) =>
                            setLoyaltyCfg({ ...loyaltyCfg, rewardTitle: e.target.value })
                          }
                          placeholder="Ex: Café Signature Offert"
                          className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#003F2F] sm:col-span-2">
                        Cadeau Défi 7/7 Hebdo (Série Régularité)
                        <input
                          type="text"
                          value={
                            loyaltyCfg.weeklyGiftTitle ??
                            '1 Pâtisserie ou Espresso Offert (Défi 7/7)'
                          }
                          onChange={(e) =>
                            setLoyaltyCfg({ ...loyaltyCfg, weeklyGiftTitle: e.target.value })
                          }
                          placeholder="Ex: 1 Pâtisserie ou Espresso Offert (Défi 7/7)"
                          className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                        Points par 1 DT
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={loyaltyCfg.pointsPerDt > 0 ? String(loyaltyCfg.pointsPerDt) : ''}
                          onChange={(e) => {
                            const clean = onlyDigits(e.target.value);
                            setLoyaltyCfg({
                              ...loyaltyCfg,
                              pointsPerDt: clean ? Number(clean) : 0,
                            });
                          }}
                          onBlur={() =>
                            setLoyaltyCfg((c) => ({
                              ...c,
                              pointsPerDt: Math.max(1, c.pointsPerDt || 10),
                            }))
                          }
                          placeholder="Ex: 10"
                          className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                        Tampons requis (4 à 10)
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={
                            loyaltyCfg.stampsRequired > 0 ? String(loyaltyCfg.stampsRequired) : ''
                          }
                          onChange={(e) => {
                            const clean = onlyDigits(e.target.value);
                            setLoyaltyCfg({
                              ...loyaltyCfg,
                              stampsRequired: clean ? Math.min(10, Number(clean)) : 0,
                            });
                          }}
                          onBlur={() =>
                            setLoyaltyCfg((c) => ({
                              ...c,
                              stampsRequired: Math.min(10, Math.max(4, c.stampsRequired || 10)),
                            }))
                          }
                          placeholder="Ex: 10"
                          className="w-full px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 focus:outline-none focus:border-[#003F2F]/60 text-sm"
                        />
                      </label>
                    </div>

                    <BouncyButton
                      type="submit"
                      className="w-full py-3 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-xs shadow-md"
                    >
                      Enregistrer les règles Fidélité
                    </BouncyButton>
                  </form>
                </AdminSectionToggleCard>
              </div>
            </div>
          )}

          {/* TAB 5: CLEAN MODULAR SETTINGS ACCORDION + ADMIN PASSWORD + MOBILE TIMETABLE */}
          {tab === 'settings' && (
            <div className="space-y-3.5 max-w-2xl mx-auto">
              <form onSubmit={handleSaveSettings} className="space-y-3">
                {/* SECTION 1: Identity */}
                <div className="glass-card rounded-[28px] overflow-hidden border border-[#003F2F]/12">
                  <BouncyButton
                    type="button"
                    onClick={() =>
                      setOpenSettingSection(openSettingSection === 'identity' ? null : 'identity')
                    }
                    className="w-full px-4 py-3.5 flex items-center justify-between text-start"
                  >
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-[#BC7E34]" />
                      <span className="text-sm font-bold text-[#003F2F]">
                        1. Identité, Logos & Accueil
                      </span>
                    </div>
                    <motion.span
                      animate={{ rotate: openSettingSection === 'identity' ? 180 : 0 }}
                      transition={SPRING_BOUNCY}
                      className="inline-flex items-center justify-center text-[#003F2F]"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.span>
                  </BouncyButton>
                  <AnimatePresence initial={false}>
                    {openSettingSection === 'identity' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 space-y-3.5 border-t border-[#003F2F]/8 pt-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {(
                              [
                                {
                                  field: 'logoUrl' as const,
                                  title: 'Logo principal du site',
                                  subtitle: 'En-tête client & menu',
                                  defaultSrc: '/images/brand/clickairouan-logo-horizontal.png',
                                  previewBox: 'h-14 w-28',
                                  testId: 'store-logo',
                                },
                                {
                                  field: 'iconUrl' as const,
                                  title: 'Icône / Emblème',
                                  subtitle: 'Wallet, tickets & app',
                                  defaultSrc: '/images/brand/clickairouan-icon.png',
                                  previewBox: 'w-14 h-14',
                                  testId: 'store-icon',
                                },
                              ] as const
                            ).map((asset) => {
                              const currentSrc =
                                (storeDraft[asset.field] || '').trim() || asset.defaultSrc;
                              return (
                                <div
                                  key={asset.field}
                                  className="rounded-2xl glass-panel border border-[#003F2F]/14 p-3 space-y-2.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="text-xs font-extrabold text-[#003F2F] truncate">
                                        {asset.title}
                                      </div>
                                      <div className="text-[10px] text-[#66706B] truncate">
                                        {asset.subtitle}
                                      </div>
                                    </div>
                                    {storeDraft[asset.field] &&
                                      storeDraft[asset.field] !== asset.defaultSrc && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            persistStoreFields(
                                              { ...storeDraftRef.current, [asset.field]: asset.defaultSrc },
                                              `${asset.title} rétabli`
                                            )
                                          }
                                          className="text-[10px] font-bold text-[#BC7E34] hover:underline shrink-0 cursor-pointer"
                                        >
                                          Défaut
                                        </button>
                                      )}
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setZoomedPreview({ src: currentSrc, alt: asset.title })
                                      }
                                      title="Agrandir l'image"
                                      className={`relative ${asset.previewBox} rounded-2xl bg-white border border-[#003F2F]/14 p-1.5 overflow-hidden shrink-0 group cursor-zoom-in`}
                                    >
                                      <ShimmerImage
                                        src={currentSrc || null}
                                        alt={asset.title}
                                        loading="eager"
                                        wrapperClassName="w-full h-full rounded-xl"
                                        className="w-full h-full object-contain"
                                      />
                                      <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#003F2F]/80 text-[#DFAF71] flex items-center justify-center opacity-85 group-hover:opacity-100">
                                        <ZoomIn className="w-3 h-3" />
                                      </span>
                                    </button>

                                    <div className="flex-1 min-w-0 space-y-1.5">
                                      <label
                                        data-testid={`upload-${asset.testId}`}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-[11px] font-bold cursor-pointer active:scale-95 transition-transform"
                                      >
                                        <Upload className="w-3 h-3" />
                                        <span>Changer photo</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            e.target.value = '';
                                            if (file) {
                                              handleImageUpload(file, (url) => {
                                                persistStoreFields(
                                                  { ...storeDraftRef.current, [asset.field]: url },
                                                  `${asset.title} enregistré`
                                                );
                                              });
                                            }
                                          }}
                                        />
                                      </label>
                                      <input
                                        type="text"
                                        data-testid={`${asset.testId}-url-input`}
                                        value={storeDraft[asset.field] || ''}
                                        onChange={(e) =>
                                          setStoreDraft({
                                            ...storeDraft,
                                            [asset.field]: e.target.value,
                                          })
                                        }
                                        placeholder="URL ou chemin image..."
                                        className="w-full min-w-0 px-2.5 py-1.5 rounded-xl glass-panel border border-[#003F2F]/20 text-[11px] text-[#003F2F]"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Nom du café
                              <input
                                type="text"
                                value={storeDraft.name}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, name: e.target.value })
                                }
                                placeholder="Ex: Click'airouan"
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Tagline
                              <input
                                type="text"
                                value={storeDraft.tagline}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, tagline: e.target.value })
                                }
                                placeholder="Ex: Coffee & Tea House · Kairouan"
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Titre Accueil (Ligne 1)
                              <input
                                type="text"
                                value={storeDraft.heroTitle}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, heroTitle: e.target.value })
                                }
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Titre Accueil (Ligne 2)
                              <input
                                type="text"
                                value={storeDraft.heroSubtitle}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, heroSubtitle: e.target.value })
                                }
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                          </div>

                          <div className="flex justify-end">
                            <BouncyButton
                              type="submit"
                              data-testid="save-identity-btn"
                              className="px-4 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold shadow-sm"
                            >
                              Enregistrer identité & logos
                            </BouncyButton>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* SECTION 2: Contact & Weekly Time Table (Clickable Time Pickers!) */}
                <div className="glass-card rounded-[28px] overflow-hidden border border-[#003F2F]/12">
                  <BouncyButton
                    type="button"
                    onClick={() =>
                      setOpenSettingSection(openSettingSection === 'hours' ? null : 'hours')
                    }
                    className="w-full px-4 py-3.5 flex items-center justify-between text-start"
                  >
                    <div className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-[#BC7E34]" />
                      <span className="text-sm font-bold text-[#003F2F]">
                        2. Contact & Horaires Hebdomadaires
                      </span>
                    </div>
                    <motion.span
                      animate={{ rotate: openSettingSection === 'hours' ? 180 : 0 }}
                      transition={SPRING_BOUNCY}
                      className="inline-flex items-center justify-center text-[#003F2F]"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.span>
                  </BouncyButton>
                  <AnimatePresence initial={false}>
                    {openSettingSection === 'hours' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-3.5 sm:px-4 pb-4 space-y-3 border-t border-[#003F2F]/8 pt-3 overflow-hidden">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Téléphone
                              <input
                                type="tel"
                                inputMode="tel"
                                value={storeDraft.phone}
                                onChange={(e) =>
                                  setStoreDraft({
                                    ...storeDraft,
                                    phone: e.target.value.replace(/[^0-9+\s-]/g, ''),
                                  })
                                }
                                placeholder="Ex: +216 77 251 433"
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Résumé Horaires
                              <input
                                type="text"
                                value={storeDraft.hours}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, hours: e.target.value })
                                }
                                placeholder="Ex: Tous les jours · 07h00 – 23h30"
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                          </div>

                          <div className="rounded-[24px] bg-[#003F2F]/[0.03] border border-[#003F2F]/12 p-2.5 sm:p-3 space-y-2.5 overflow-hidden">
                            <div className="text-[11px] font-bold text-[#003F2F] px-1">
                              Planning Lun – Dim (touchez l’heure pour sélectionner)
                            </div>
                            <div className="space-y-2.5">
                              {(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS).map((day, dIdx) => (
                                <div
                                  key={day.key}
                                  data-testid="timetable-row"
                                  className="flex items-center justify-between gap-2.5 text-xs w-full min-w-0 px-3 py-2 rounded-full bg-white/95 border border-[#003F2F]/10 shadow-2xs"
                                >
                                  <span className="font-extrabold text-[11px] text-[#003F2F] w-7 shrink-0">
                                    {DAY_LABELS_FR[day.key]}
                                  </span>

                                  <div className="flex items-center justify-center gap-2 min-w-0 flex-1">
                                    <span
                                      className={`inline-flex items-center justify-center rounded-full bg-[#FAF9F5] border border-[#003F2F]/18 px-2 py-1 w-[78px] sm:w-[94px] shrink min-w-0 ${
                                        day.closed ? 'opacity-45' : ''
                                      }`}
                                    >
                                      <input
                                        type="time"
                                        disabled={day.closed}
                                        aria-label={`${DAY_LABELS_FR[day.key]} ouverture`}
                                        value={toHtmlTime(day.open, '08:00')}
                                        onChange={(e) => {
                                          const next = [
                                            ...(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS),
                                          ];
                                          next[dIdx] = {
                                            ...next[dIdx],
                                            open: fromHtmlTime(e.target.value),
                                          };
                                          setStoreDraft({ ...storeDraft, weeklyHours: next });
                                        }}
                                        className="w-full min-w-0 bg-transparent border-0 p-0 text-[10px] sm:text-xs font-bold text-center text-[#003F2F] cursor-pointer focus:outline-none [&::-webkit-calendar-picker-indicator]:hidden"
                                      />
                                    </span>

                                    <span className="text-[10px] font-bold text-[#66706B]/60 shrink-0">
                                      –
                                    </span>

                                    <span
                                      className={`inline-flex items-center justify-center rounded-full bg-[#FAF9F5] border border-[#003F2F]/18 px-2 py-1 w-[78px] sm:w-[94px] shrink min-w-0 ${
                                        day.closed ? 'opacity-45' : ''
                                      }`}
                                    >
                                      <input
                                        type="time"
                                        disabled={day.closed}
                                        aria-label={`${DAY_LABELS_FR[day.key]} fermeture`}
                                        value={toHtmlTime(day.close, '23:30')}
                                        onChange={(e) => {
                                          const next = [
                                            ...(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS),
                                          ];
                                          next[dIdx] = {
                                            ...next[dIdx],
                                            close: fromHtmlTime(e.target.value),
                                          };
                                          setStoreDraft({ ...storeDraft, weeklyHours: next });
                                        }}
                                        className="w-full min-w-0 bg-transparent border-0 p-0 text-[10px] sm:text-xs font-bold text-center text-[#003F2F] cursor-pointer focus:outline-none [&::-webkit-calendar-picker-indicator]:hidden"
                                      />
                                    </span>
                                  </div>

                                  <BouncyButton
                                    type="button"
                                    onClick={() => {
                                      const next = [
                                        ...(storeDraft.weeklyHours || DEFAULT_WEEKLY_HOURS),
                                      ];
                                      next[dIdx] = { ...next[dIdx], closed: !next[dIdx].closed };
                                      setStoreDraft({ ...storeDraft, weeklyHours: next });
                                    }}
                                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold shrink-0 ${
                                      day.closed
                                        ? 'bg-[#6A1413] text-white'
                                        : 'bg-[#61CE70]/25 text-[#003F2F]'
                                    }`}
                                  >
                                    {day.closed ? 'Fermé' : 'Ouvert'}
                                  </BouncyButton>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* SECTION 3: Wi-Fi & Table Service */}
                <div className="glass-card rounded-[28px] overflow-hidden border border-[#003F2F]/12">
                  <BouncyButton
                    type="button"
                    onClick={() =>
                      setOpenSettingSection(openSettingSection === 'wifi' ? null : 'wifi')
                    }
                    className="w-full px-4 py-3.5 flex items-center justify-between text-start"
                  >
                    <div className="flex items-center gap-2.5">
                      <Wifi className="w-4 h-4 text-[#BC7E34]" />
                      <span className="text-sm font-bold text-[#003F2F]">
                        3. Wi-Fi, Tables & Devise
                      </span>
                    </div>
                    <motion.span
                      animate={{ rotate: openSettingSection === 'wifi' ? 180 : 0 }}
                      transition={SPRING_BOUNCY}
                      className="inline-flex items-center justify-center text-[#003F2F]"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.span>
                  </BouncyButton>
                  <AnimatePresence initial={false}>
                    {openSettingSection === 'wifi' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[#003F2F]/8 pt-3">
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Réseau Wi-Fi (SSID)
                            <input
                              type="text"
                              value={storeDraft.wifiSsid || ''}
                              onChange={(e) =>
                                setStoreDraft({ ...storeDraft, wifiSsid: e.target.value })
                              }
                              placeholder="Click'airouan_Guest"
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Mot de passe Wi-Fi
                            <input
                              type="text"
                              value={storeDraft.wifiPassword || ''}
                              onChange={(e) =>
                                setStoreDraft({ ...storeDraft, wifiPassword: e.target.value })
                              }
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Nombre de tables
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={storeDraft.tableCount > 0 ? String(storeDraft.tableCount) : ''}
                              onChange={(e) => {
                                const clean = onlyDigits(e.target.value);
                                setStoreDraft({
                                  ...storeDraft,
                                  tableCount: clean ? Math.min(99, Number(clean)) : 0,
                                });
                              }}
                              onBlur={() =>
                                setStoreDraft((s) => ({
                                  ...s,
                                  tableCount: Math.min(99, Math.max(1, s.tableCount || 20)),
                                }))
                              }
                              placeholder="Ex: 20"
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Devise
                            <input
                              type="text"
                              value={storeDraft.currency}
                              onChange={(e) =>
                                setStoreDraft({ ...storeDraft, currency: e.target.value })
                              }
                              placeholder="Ex: DT"
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Latitude GPS Café
                            <input
                              type="number"
                              step="0.0000001"
                              value={storeDraft.latitude ?? 35.6793375}
                              onChange={(e) =>
                                setStoreDraft({
                                  ...storeDraft,
                                  latitude: Number(e.target.value) || 35.6793375,
                                })
                              }
                              placeholder="35.6793375"
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Longitude GPS Café
                            <input
                              type="number"
                              step="0.0000001"
                              value={storeDraft.longitude ?? 10.0997969}
                              onChange={(e) =>
                                setStoreDraft({
                                  ...storeDraft,
                                  longitude: Number(e.target.value) || 10.0997969,
                                })
                              }
                              placeholder="10.0997969"
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F] sm:col-span-2">
                            Rayon Proximité E-mail/Wallet (mètres)
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={String(storeDraft.proximityRadiusMeters ?? 500)}
                              onChange={(e) => {
                                const clean = onlyDigits(e.target.value);
                                setStoreDraft({
                                  ...storeDraft,
                                  proximityRadiusMeters: clean ? Math.min(5000, Number(clean)) : 0,
                                });
                              }}
                              onBlur={() =>
                                setStoreDraft((s) => ({
                                  ...s,
                                  proximityRadiusMeters: Math.max(
                                    100,
                                    s.proximityRadiusMeters || 450
                                  ),
                                }))
                              }
                              placeholder="450"
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* SECTION 4: Receipt Texts, Social Links & Data Backup */}
                <div className="glass-card rounded-[28px] overflow-hidden border border-[#003F2F]/12">
                  <BouncyButton
                    type="button"
                    onClick={() =>
                      setOpenSettingSection(openSettingSection === 'receipt' ? null : 'receipt')
                    }
                    className="w-full px-4 py-3.5 flex items-center justify-between text-start"
                  >
                    <div className="flex items-center gap-2.5">
                      <Download className="w-4 h-4 text-[#BC7E34]" />
                      <span className="text-sm font-bold text-[#003F2F]">
                        4. Reçu, Réseaux & Sauvegarde
                      </span>
                    </div>
                    <motion.span
                      animate={{ rotate: openSettingSection === 'receipt' ? 180 : 0 }}
                      transition={SPRING_BOUNCY}
                      className="inline-flex items-center justify-center text-[#003F2F]"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.span>
                  </BouncyButton>
                  <AnimatePresence initial={false}>
                    {openSettingSection === 'receipt' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 space-y-3 border-t border-[#003F2F]/8 pt-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Salutation Reçu
                              <input
                                type="text"
                                value={storeDraft.receiptGreeting}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, receiptGreeting: e.target.value })
                                }
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Note Pied de Ticket
                              <input
                                type="text"
                                value={storeDraft.receiptFooterNote}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, receiptFooterNote: e.target.value })
                                }
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Instagram
                              <input
                                type="url"
                                value={storeDraft.instagramUrl || ''}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, instagramUrl: e.target.value })
                                }
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                              Facebook
                              <input
                                type="url"
                                value={storeDraft.facebookUrl || ''}
                                onChange={(e) =>
                                  setStoreDraft({ ...storeDraft, facebookUrl: e.target.value })
                                }
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                              />
                            </label>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                            <BouncyButton
                              type="button"
                              onClick={handleExportJson}
                              className="flex-1 py-2.5 px-4 rounded-full glass-panel border border-[#003F2F]/20 text-xs font-bold text-[#003F2F] flex items-center justify-center gap-2"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Exporter JSON
                            </BouncyButton>
                            <BouncyButton
                              type="button"
                              onClick={handleResetMenu}
                              className="flex-1 py-2.5 px-4 rounded-full bg-[#6A1413]/12 text-[#6A1413] text-xs font-bold flex items-center justify-center gap-2"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Réinitialiser menu
                            </BouncyButton>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <BouncyButton
                  type="submit"
                  className="w-full py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm shadow-lg"
                >
                  Enregistrer les paramètres du café
                </BouncyButton>
              </form>

              {/* SECTION 5: Dedicated Admin Password / PIN Changer */}
              <div className="glass-card rounded-[28px] overflow-hidden border border-[#003F2F]/15">
                <BouncyButton
                  type="button"
                  onClick={() =>
                    setOpenSettingSection(openSettingSection === 'security' ? null : 'security')
                  }
                  className="w-full px-4 py-3.5 flex items-center justify-between text-start"
                >
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="w-4 h-4 text-[#6A1413]" />
                    <span className="text-sm font-bold text-[#003F2F]">
                      5. Sécurité & Mot de passe Admin
                    </span>
                  </div>
                  <motion.span
                    animate={{ rotate: openSettingSection === 'security' ? 180 : 0 }}
                    transition={SPRING_BOUNCY}
                    className="inline-flex items-center justify-center text-[#003F2F]"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </motion.span>
                </BouncyButton>
                <AnimatePresence initial={false}>
                  {openSettingSection === 'security' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <form
                        onSubmit={handleChangePasswordSubmit}
                        className="px-4 pb-4 space-y-3 border-t border-[#003F2F]/8 pt-3"
                      >
                        <label className="block space-y-1 text-xs font-semibold text-[#003F2F]">
                          Mot de passe actuel
                          <input
                            type="password"
                            required
                            value={pwdCurrent}
                            onChange={(e) => setPwdCurrent(e.target.value)}
                            placeholder="Actuel (défaut : 1234)"
                            className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                          />
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Nouveau mot de passe (min 4 car.)
                            <input
                              type="password"
                              required
                              minLength={4}
                              value={pwdNew}
                              onChange={(e) => setPwdNew(e.target.value)}
                              placeholder="Nouveau..."
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                          <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                            Confirmer le nouveau
                            <input
                              type="password"
                              required
                              minLength={4}
                              value={pwdConfirm}
                              onChange={(e) => setPwdConfirm(e.target.value)}
                              placeholder="Confirmer..."
                              className="w-full min-w-0 px-3.5 py-2.5 rounded-2xl glass-panel border border-[#003F2F]/22 text-sm"
                            />
                          </label>
                        </div>
                        {pwdError && (
                          <p className="text-xs font-bold text-[#6A1413] bg-[#6A1413]/10 rounded-xl px-3 py-2">
                            {pwdError}
                          </p>
                        )}
                        <BouncyButton
                          type="submit"
                          disabled={pwdSaving}
                          className="w-full py-3 rounded-full bg-[#6A1413] text-white font-bold text-xs shadow-md disabled:opacity-60"
                        >
                          {pwdSaving ? 'Vérification...' : 'Mettre à jour le mot de passe Admin'}
                        </BouncyButton>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SECTION 6: Table-Specific QR Codes (01 -> N) */}
              <div data-testid="table-qr-section-card">
                <AdminSectionToggleCard
                  open={openSettingSection === 'qr'}
                  onToggle={() =>
                    setOpenSettingSection(openSettingSection === 'qr' ? null : 'qr')
                  }
                  icon={<QrCode className="w-4 h-4" />}
                  title={`6. QR Codes des Tables (01 → ${String(storeDraft.tableCount || 20).padStart(2, '0')})`}
                  subtitle="Téléchargez un QR unique par table (ouvre directement le menu sur sa table)"
                >
                  <TableQrStudioPanel
                    tableCount={storeDraft.tableCount}
                    onCopied={(msg) => showToast(msg)}
                  />
                </AdminSectionToggleCard>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      )}

      {/* ============ PERSISTENT WAITER SONAR POP-UP MODAL (Stops ONLY on explicit waiter interaction) ============ */}
      <AnimatePresence>
        {hasPendingWaiter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.16 } }}
            className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-md touch-none overscroll-none flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 18, transition: { duration: 0.16 } }}
              transition={SPRING_BOUNCY}
              onClick={(e) => {
                e.stopPropagation();
                unlockAudioEngine({ skipElPrime: true });
                void fireSonarNow();
              }}
              className="w-full max-w-sm rounded-[32px] bg-[#FAF9F5] border border-[#003F2F]/12 shadow-[0_20px_50px_rgba(18,23,21,0.24)] p-6 space-y-4 text-center"
            >
              {/* Animated Concentric Sonar Pulse */}
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-[#6A1413]/35 animate-ping" />
                <div className="relative w-16 h-16 rounded-full bg-[#6A1413] text-[#DFAF71] flex items-center justify-center shadow-xl">
                  <BellRing className="w-8 h-8 animate-bounce" />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="inline-block px-3 py-0.5 rounded-full bg-[#6A1413]/12 text-[#6A1413] text-[10px] font-extrabold uppercase tracking-wider">
                  Sonar Serveur Actif · {pendingWaiterCalls.length} en attente
                </span>
                <h2 className="text-2xl font-extrabold text-[#003F2F]">
                  Appel en Salle !
                </h2>
              </div>

              <div className="space-y-2.5 max-h-60 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar text-start">
                {pendingWaiterCalls.map((call) => (
                  <div
                    key={call.id}
                    className="rounded-2xl bg-white border border-[#003F2F]/12 p-3.5 space-y-2.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-base font-extrabold text-[#003F2F]">
                          Table {call.tableNumber}
                        </div>
                        <div className="text-xs font-bold text-[#6A1413]">{call.reason}</div>
                        {call.note && (
                          <p className="text-xs italic text-[#66706B] mt-0.5">« {call.note} »</p>
                        )}
                      </div>
                      <span className="text-[11px] font-mono-receipt text-[#66706B]">
                        {new Date(call.createdAt).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <BouncyButton
                        onClick={(e) => {
                          e.stopPropagation();
                          handleWaiterStatus(call, 'acknowledged');
                        }}
                        className="py-2.5 px-3 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-extrabold shadow-sm"
                      >
                        J'y vais · Acquitter
                      </BouncyButton>
                      <BouncyButton
                        onClick={(e) => {
                          e.stopPropagation();
                          handleWaiterStatus(call, 'resolved');
                        }}
                        className="py-2.5 px-3 rounded-full bg-[#61CE70] text-[#003F2F] text-xs font-extrabold shadow-sm"
                      >
                        Marquer Résolu
                      </BouncyButton>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============ UNIFIED SLIDE-TO-DELETE VERIFIER POP-UP ============ */}
      <AnimatePresence>
        {confirmSingleDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmSingleDelete(null)}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm touch-none overscroll-none flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 14, filter: 'blur(4px)' }}
              animate={{ scale: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ scale: 0.9, y: 14, filter: 'blur(4px)' }}
              transition={SPRING_BOUNCY}
              onClick={(e) => e.stopPropagation()}
              data-testid="single-delete-confirm-modal"
              className="w-full max-w-sm rounded-[28px] bg-[#FAF9F5] border border-[#003F2F]/12 p-5 shadow-[0_20px_50px_rgba(18,23,21,0.22)] space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#EFECE4] shrink-0">
                  {confirmSingleDelete.kind === 'item' && confirmSingleDelete.item.image ? (
                    <ShimmerImage
                      src={confirmSingleDelete.item.image}
                      alt={confirmSingleDelete.item.name}
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                  ) : confirmSingleDelete.kind === 'category' && confirmSingleDelete.cat.image ? (
                    <ShimmerImage
                      src={confirmSingleDelete.cat.image}
                      alt={confirmSingleDelete.cat.name}
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full skeleton-shimmer flex items-center justify-center text-[#6A1413]">
                      <AnimatedTrashIcon active className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6A1413]">
                    Confirmation de suppression
                  </span>
                  <h3 className="text-base font-extrabold text-[#003F2F] truncate">
                    {confirmSingleDelete.kind === 'item'
                      ? confirmSingleDelete.item.name
                      : confirmSingleDelete.kind === 'category'
                      ? confirmSingleDelete.cat.name
                      : confirmSingleDelete.kind === 'order'
                      ? `Ticket #${confirmSingleDelete.ord.orderNumber}`
                      : `Table ${confirmSingleDelete.call.tableNumber}`}
                  </h3>
                  <p className="text-xs font-bold text-[#BC7E34]">
                    {confirmSingleDelete.kind === 'item'
                      ? formatDT(confirmSingleDelete.item.price, store.currency)
                      : confirmSingleDelete.kind === 'category'
                      ? `${optItems.filter((i) => i.categoryId === confirmSingleDelete.cat.id).length} article(s)`
                      : confirmSingleDelete.kind === 'order'
                      ? formatDT(confirmSingleDelete.ord.total, store.currency)
                      : confirmSingleDelete.call.reason}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#66706B] leading-relaxed">
                {confirmSingleDelete.kind === 'item'
                  ? 'Voulez-vous vraiment supprimer définitivement cet article du menu ?'
                  : confirmSingleDelete.kind === 'category'
                  ? `Voulez-vous supprimer définitivement la catégorie « ${confirmSingleDelete.cat.name} » ?`
                  : confirmSingleDelete.kind === 'order'
                  ? `Voulez-vous supprimer définitivement la commande #${confirmSingleDelete.ord.orderNumber} ?`
                  : `Voulez-vous supprimer cet appel serveur de la Table ${confirmSingleDelete.call.tableNumber} ?`}
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <BouncyButton
                  onClick={() => setConfirmSingleDelete(null)}
                  className="py-3 px-3 rounded-full glass-card border border-[#003F2F]/15 text-[11px] font-bold text-[#003F2F] whitespace-nowrap"
                >
                  Annuler
                </BouncyButton>
                <BouncyButton
                  onClick={handleConfirmSingleDelete}
                  className="py-3 px-3 rounded-full bg-[#6A1413] text-white text-[11px] font-extrabold shadow-md flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <AnimatedTrashIcon className="w-3.5 h-3.5" />
                  <span>Supprimer pour de vrai</span>
                </BouncyButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SHARED MULTI-DELETE CONFIRMATION MODAL */}
      <AnimatePresence>
        {confirmBulkDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.16 } }}
            onClick={() => setConfirmBulkDelete(null)}
            className="fixed inset-0 z-[82] bg-black/60 backdrop-blur-sm touch-none overscroll-none flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 14, transition: { duration: 0.16 } }}
              transition={SPRING_BOUNCY}
              onClick={(e) => e.stopPropagation()}
              data-testid="bulk-delete-confirm-modal"
              className="w-full max-w-sm rounded-[28px] bg-[#FAF9F5] border border-[#003F2F]/12 p-5 shadow-[0_20px_50px_rgba(18,23,21,0.22)] space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#6A1413]/12 text-[#6A1413] flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6A1413]">
                    Suppression multiple
                  </span>
                  <h3 className="text-base font-extrabold text-[#003F2F] truncate">
                    {confirmBulkDelete.title}
                  </h3>
                </div>
              </div>

              <p className="text-xs text-[#66706B] leading-relaxed">
                Confirmez-vous la suppression définitive de {confirmBulkDelete.ids.length} élément(s) sélectionné(s) ?
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <BouncyButton
                  onClick={() => setConfirmBulkDelete(null)}
                  className="py-3 rounded-full glass-card border border-[#003F2F]/15 text-xs font-bold text-[#003F2F]"
                >
                  Annuler
                </BouncyButton>
                <BouncyButton
                  onClick={handleConfirmBulkDelete}
                  className="py-3 rounded-full bg-[#6A1413] text-white text-xs font-extrabold shadow-md"
                >
                  Confirmer ({confirmBulkDelete.ids.length})
                </BouncyButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CLIENT LOYALTY QR & CARD SCANNER TERMINAL */}
      <LoyaltyQrScannerModal
        open={scannerOpen}
        loyaltyConfig={loyaltyCfg}
        onClose={() => setScannerOpen(false)}
        onMemberUpdated={(updatedMember, unlockedReward, msg) => {
          setLoyaltyMembers((cur) => {
            const exists = cur.some((m) => m.id === updatedMember.id);
            return exists
              ? cur.map((m) => (m.id === updatedMember.id ? updatedMember : m))
              : [updatedMember, ...cur];
          });
          if (unlockedReward) void fireSonarNow();
          showToast(msg);
        }}
      />

      {/* MOBILE-FIRST ITEM EDITOR SHEET */}
      <BouncyBottomSheet
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        asForm
        testId="item-editor-sheet"
        onSubmit={(e) => {
          const parsedPrice = priceDraft === '' || priceDraft === '.' ? 0 : Number(priceDraft);
          setEditingItem((prev) => (prev ? { ...prev, price: parsedPrice } : prev));
          handleSaveItem(e);
        }}
        panelClassName="bg-[#FAF9F5] border border-white/80"
        bodyClassName="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5 no-scrollbar overscroll-contain touch-pan-y"
        header={
          <div className="flex items-center justify-between pb-1 border-b border-[#003F2F]/8">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BC7E34] block">
                {isNewItem ? 'Création Menu' : 'Édition Menu'}
              </span>
              <h2 className="text-lg font-bold text-[#003F2F]">
                {isNewItem ? 'Nouvel article' : 'Modifier l’article'}
              </h2>
            </div>
            <BouncyButton
              type="button"
              onClick={() => setEditingItem(null)}
              aria-label="Fermer éditeur d'article"
              className="w-9 h-9 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </BouncyButton>
          </div>
        }
        footer={
          <div className="px-5 py-3.5 border-t border-[#003F2F]/8 flex items-center gap-2.5 safe-pb">
            <BouncyButton
              type="submit"
              className="flex-1 h-11.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm shadow-lg"
            >
              Enregistrer les modifications
            </BouncyButton>
          </div>
        }
      >
        {activeEditingItem && (
          <>
            {/* SECTION 1: Photo & Nom */}
            <div className="rounded-[24px] bg-white/80 border border-[#003F2F]/10 p-3.5 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BC7E34] block">
                1. Visuel & Nom
              </span>
              <div className="flex items-center gap-3.5">
                {activeEditingItem.image ? (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomedPreview({
                        src: activeEditingItem.image || '',
                        alt: activeEditingItem.name || 'Article',
                      })
                    }
                    className="relative w-20 h-20 rounded-[20px] overflow-hidden bg-[#EFECE4] shrink-0 border border-[#003F2F]/10 group cursor-zoom-in"
                    aria-label="Agrandir photo article"
                  >
                    <ShimmerImage
                      src={activeEditingItem.image}
                      alt={activeEditingItem.name || 'Article'}
                      loading="eager"
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#003F2F]/80 text-[#DFAF71] flex items-center justify-center">
                      <ZoomIn className="w-3 h-3" />
                    </span>
                  </button>
                ) : (
                  <div className="w-20 h-20 rounded-[20px] overflow-hidden bg-[#EFECE4] shrink-0 border border-[#003F2F]/10">
                    <ShimmerImage
                      src={null}
                      alt=""
                      wrapperClassName="w-full h-full"
                      placeholderContent={<ImagePlus className="w-6 h-6 text-[#003F2F]/45" />}
                    />
                  </div>
                )}
                <div className="flex-1 min-w-0 space-y-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold cursor-pointer active:scale-95 transition-transform">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Photo depuis mobile</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) {
                          handleImageUpload(file, (url) =>
                            setEditingItem((prev) => (prev ? { ...prev, image: url } : prev))
                          );
                        }
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={activeEditingItem.image || ''}
                    onChange={(e) =>
                      setEditingItem((prev) => (prev ? { ...prev, image: e.target.value } : prev))
                    }
                    placeholder="Ou URL / chemin image..."
                    className="w-full px-3 py-2 rounded-2xl glass-card border border-[#003F2F]/20 focus:outline-none focus:border-[#003F2F]/60 text-xs text-[#003F2F]"
                  />
                </div>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-[#003F2F]">
                Nom de l’article
                <input
                  type="text"
                  required
                  value={activeEditingItem.name || ''}
                  onChange={(e) =>
                    setEditingItem((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                  }
                  placeholder="Ex: Crêpe Dubaï"
                  className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/20 text-sm"
                />
              </label>
            </div>

            {/* SECTION 2: Catégorie & Tarification */}
            <div className="rounded-[24px] bg-white/80 border border-[#003F2F]/10 p-3.5 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BC7E34] block">
                2. Catégorie & Prix
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-[#003F2F] block">Catégorie</span>
                  <AdminSelect
                    ariaLabel="Catégorie de l'article"
                    value={activeEditingItem.categoryId || ''}
                    onChange={(catId) =>
                      setEditingItem((prev) => (prev ? { ...prev, categoryId: catId } : prev))
                    }
                    options={sortedCategories.map((c) => ({
                      value: c.id,
                      label: prettifyCategoryName(c.name),
                    }))}
                  />
                </div>
                <label className="space-y-1 text-xs font-semibold text-[#003F2F]">
                  Prix ({store.currency})
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={priceDraft}
                    onChange={(e) => {
                      const clean = onlyDecimal(e.target.value, false);
                      setPriceDraft(clean);
                      setEditingItem((prev) =>
                        prev
                          ? { ...prev, price: clean === '' || clean === '.' ? 0 : Number(clean) }
                          : prev
                      );
                    }}
                    placeholder="Ex: 7.5"
                    className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/20 text-sm font-bold text-[#003F2F]"
                  />
                </label>
              </div>
            </div>

            {/* SECTION 3: Description & Ingrédients */}
            <div className="rounded-[24px] bg-white/80 border border-[#003F2F]/10 p-3.5 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BC7E34] block">
                3. Présentation & Composition
              </span>
              <label className="block space-y-1 text-xs font-semibold text-[#003F2F]">
                Sous-titre / Description courte
                <input
                  type="text"
                  value={activeEditingItem.description || ''}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev ? { ...prev, description: e.target.value } : prev
                    )
                  }
                  placeholder="Ex: Double shot & lait onctueux"
                  className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/20 text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-[#003F2F]">
                Ingrédients / Détails complets
                <textarea
                  rows={2}
                  value={activeEditingItem.ingredient || ''}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev ? { ...prev, ingredient: e.target.value } : prev
                    )
                  }
                  placeholder="Liste des ingrédients..."
                  className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/20 text-sm"
                />
              </label>
            </div>

            {/* SECTION 4: Variantes & Statut */}
            <div className="rounded-[24px] bg-white/80 border border-[#003F2F]/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#BC7E34]">
                  4. Tailles, Variantes & Statut
                </span>
                <BouncyButton
                  type="button"
                  onClick={() => {
                    const cur = activeEditingItem.variants || [];
                    const nextIdx = cur.length;
                    setVariantDeltaDrafts((d) => ({ ...d, [nextIdx]: '0' }));
                    setEditingItem((prev) =>
                      prev
                        ? {
                            ...prev,
                            variants: [
                              ...(prev.variants || []),
                              {
                                label: cur.length === 0 ? 'S' : cur.length === 1 ? 'M' : 'L',
                                priceDelta: 0,
                              },
                            ],
                          }
                        : prev
                    );
                  }}
                  className="px-3 py-1 rounded-full bg-[#BC7E34]/12 text-xs font-bold text-[#BC7E34] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter taille
                </BouncyButton>
              </div>

              {(activeEditingItem.variants || []).map((v: ItemVariant, vIdx: number) => (
                <div key={vIdx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={v.label}
                    onChange={(e) => {
                      const next = [...(activeEditingItem.variants || [])];
                      next[vIdx] = { ...next[vIdx], label: e.target.value };
                      setEditingItem((prev) => (prev ? { ...prev, variants: next } : prev));
                    }}
                    placeholder="Taille (ex: M)"
                    className="flex-1 min-w-0 px-3 py-2 rounded-2xl glass-card border border-[#003F2F]/20 text-xs"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={variantDeltaDrafts[vIdx] ?? String(v.priceDelta)}
                    onChange={(e) => {
                      const clean = onlyDecimal(e.target.value, true);
                      setVariantDeltaDrafts((d) => ({ ...d, [vIdx]: clean }));
                      const next = [...(activeEditingItem.variants || [])];
                      next[vIdx] = {
                        ...next[vIdx],
                        priceDelta:
                          clean === '' || clean === '-' || clean === '.' || clean === '-.'
                            ? 0
                            : Number(clean),
                      };
                      setEditingItem((prev) => (prev ? { ...prev, variants: next } : prev));
                    }}
                    placeholder="+0.5 DT"
                    className="w-24 px-3 py-2 rounded-2xl glass-card border border-[#003F2F]/20 text-xs font-bold text-center text-[#003F2F]"
                  />
                  <BouncyButton
                    type="button"
                    onClick={() => {
                      const next = (activeEditingItem.variants || []).filter(
                        (_, i) => i !== vIdx
                      );
                      const nextDrafts: Record<number, string> = {};
                      next.forEach((nv, i) => {
                        nextDrafts[i] = String(nv.priceDelta ?? 0);
                      });
                      setVariantDeltaDrafts(nextDrafts);
                      setEditingItem((prev) => (prev ? { ...prev, variants: next } : prev));
                    }}
                    className="w-8 h-8 rounded-full bg-[#6A1413]/10 text-[#6A1413] flex items-center justify-center shrink-0"
                    aria-label="Supprimer variante"
                  >
                    <X className="w-3.5 h-3.5" />
                  </BouncyButton>
                </div>
              ))}

              <div className="flex flex-wrap gap-2 pt-1">
                {(
                  [
                    ['available', 'Disponible'],
                    ['isBestseller', 'Best-seller'],
                    ['isNew', 'Nouveau'],
                  ] as const
                ).map(([field, label]) => {
                  const active = Boolean(activeEditingItem[field]);
                  return (
                    <BouncyButton
                      key={field}
                      type="button"
                      onClick={() =>
                        setEditingItem((prev) => (prev ? { ...prev, [field]: !active } : prev))
                      }
                      className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                        active ? 'bg-[#003F2F] text-[#DFAF71]' : 'glass-card text-[#66706B]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-white" />}
                      {label}
                    </BouncyButton>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </BouncyBottomSheet>

      {/* CATEGORY EDITOR SHEET */}
      <BouncyBottomSheet
        open={Boolean(editingCat)}
        onClose={() => setEditingCat(null)}
        asForm
        onSubmit={handleSaveCategory}
        maxWidthClass="sm:max-w-md"
        testId="category-editor-sheet"
        panelClassName="bg-[#FAF9F5] border border-white/80"
        bodyClassName="flex-1 overflow-y-auto px-5 pb-4 space-y-4 no-scrollbar overscroll-contain touch-pan-y"
        header={
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#003F2F]">
              {isNewCat ? 'Nouvelle catégorie' : 'Modifier catégorie'}
            </h3>
            <BouncyButton
              type="button"
              onClick={() => setEditingCat(null)}
              aria-label="Fermer éditeur catégorie"
              className="w-8 h-8 rounded-full bg-[#003F2F]/10 text-[#003F2F] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </BouncyButton>
          </div>
        }
        footer={
          <div className="px-5 py-3.5 border-t border-[#003F2F]/8 safe-pb">
            <BouncyButton
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#003F2F] text-[#DFAF71] font-bold text-sm"
            >
              Enregistrer
            </BouncyButton>
          </div>
        }
      >
        {activeEditingCat && (
          <>
            <label className="block space-y-1 text-xs font-semibold text-[#003F2F]">
              Nom
              <input
                type="text"
                required
                value={activeEditingCat.name || ''}
                onChange={(e) =>
                  setEditingCat((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                }
                placeholder="Ex: SPÉCIALITÉS"
                className="w-full px-3.5 py-2.5 rounded-2xl glass-card border border-[#003F2F]/22 text-sm"
              />
            </label>

            <div className="flex items-center gap-3">
              {activeEditingCat.image ? (
                <button
                  type="button"
                  onClick={() =>
                    setZoomedPreview({
                      src: activeEditingCat.image || '',
                      alt: activeEditingCat.name || 'Catégorie',
                    })
                  }
                  className="relative w-16 h-16 rounded-2xl overflow-hidden bg-[#EFECE4] shrink-0 group cursor-zoom-in"
                  aria-label="Agrandir photo catégorie"
                >
                  <ShimmerImage
                    src={activeEditingCat.image}
                    alt={activeEditingCat.name || 'Catégorie'}
                    loading="eager"
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 w-4.5 h-4.5 rounded-full bg-[#003F2F]/80 text-[#DFAF71] flex items-center justify-center">
                    <ZoomIn className="w-2.5 h-2.5" />
                  </span>
                </button>
              ) : (
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#EFECE4] shrink-0">
                  <ShimmerImage
                    src={null}
                    alt=""
                    wrapperClassName="w-full h-full"
                    placeholderContent={<ImagePlus className="w-5 h-5 text-[#003F2F]/45" />}
                  />
                </div>
              )}
              <div className="flex-1 space-y-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choisir photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        handleImageUpload(file, (url) =>
                          setEditingCat((prev) => (prev ? { ...prev, image: url } : prev))
                        );
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={activeEditingCat.image || ''}
                  onChange={(e) =>
                    setEditingCat((prev) => (prev ? { ...prev, image: e.target.value } : prev))
                  }
                  placeholder="Chemin ou URL image..."
                  className="w-full px-3 py-1.5 rounded-xl glass-card border border-[#003F2F]/22 text-xs"
                />
              </div>
            </div>
          </>
        )}
      </BouncyBottomSheet>

      <BouncyZoomLightbox
        open={Boolean(zoomedPreview?.src)}
        src={zoomedPreview?.src || ''}
        alt={zoomedPreview?.alt || 'Aperçu'}
        onClose={() => setZoomedPreview(null)}
      />

      {/* Transparent outside-click dismisser for compact card Three-Dots popovers */}
      {(articleMenuItem || catMenuCat) && (
        <div
          className="fixed inset-0 z-[70] touch-none overscroll-none"
          onClick={() => {
            setArticleMenuItem(null);
            setCatMenuCat(null);
          }}
        />
      )}
    </motion.div>
  );
};
