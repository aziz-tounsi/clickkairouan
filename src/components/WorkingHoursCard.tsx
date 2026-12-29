import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Clock } from 'lucide-react';
import type { AppLang, StoreConfig, WeeklyDayHour } from '../types';
import { BouncyButton, SPRING_SMOOTH } from './Bouncy';
import { useT } from '../i18n';

interface WorkingHoursCardProps {
  store: StoreConfig;
  lang: AppLang;
  compact?: boolean;
}

const DEFAULT_DAYS: WeeklyDayHour[] = [
  { key: 'mon', open: '08h00', close: '23h00', closed: false },
  { key: 'tue', open: '08h00', close: '23h00', closed: false },
  { key: 'wed', open: '08h00', close: '23h00', closed: false },
  { key: 'thu', open: '08h00', close: '23h00', closed: false },
  { key: 'fri', open: '08h00', close: '23h00', closed: false },
  { key: 'sat', open: '08h00', close: '23h00', closed: false },
  { key: 'sun', open: '08h00', close: '23h00', closed: false },
];

const KEY_BY_JS_DAY: WeeklyDayHour['key'][] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const WorkingHoursCard: React.FC<WorkingHoursCardProps> = ({
  store,
  lang,
  compact = false,
}) => {
  const t = useT(lang);
  const [expanded, setExpanded] = useState(false);

  const days = useMemo(() => {
    if (Array.isArray(store.weeklyHours) && store.weeklyHours.length === 7) {
      return store.weeklyHours;
    }
    return DEFAULT_DAYS;
  }, [store.weeklyHours]);

  const todayKey = KEY_BY_JS_DAY[new Date().getDay()];
  const todayEntry = days.find((d) => d.key === todayKey) || days[0];
  const isTodayOpen = !todayEntry?.closed;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-[24px] bg-white/92 backdrop-blur-xl border border-[#003F2F]/10 shadow-[0_12px_32px_rgba(0,63,47,0.06)] overflow-hidden"
    >
      {/* Minimal Single-Row Header Trigger (Collapsed by default) */}
      <BouncyButton
        onClick={() => setExpanded((prev) => !prev)}
        holdScale={0.985}
        className={`w-full flex items-center justify-between gap-2.5 text-start ${
          compact ? 'px-3.5 py-3' : 'px-4 py-3.5'
        }`}
        aria-expanded={expanded}
        aria-label={t.openingHoursTitle}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#003F2F] text-[#DFAF71] flex items-center justify-center shrink-0 shadow-xs">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[#003F2F] tracking-tight truncate">
                {t.openingHoursTitle}
              </span>
              <span className="text-[11px] font-semibold text-[#BC7E34]">
                {t.days[todayKey]}
              </span>
            </div>
            <p dir="ltr" className="text-xs font-semibold text-[#66706B] truncate">
              {todayEntry.closed ? t.closed : `${todayEntry.open} — ${todayEntry.close}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
              isTodayOpen
                ? 'bg-[#003F2F]/8 text-[#003F2F]'
                : 'bg-[#6A1413]/10 text-[#6A1413]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isTodayOpen ? 'bg-[#61CE70]' : 'bg-[#6A1413]'
              }`}
            />
            {isTodayOpen ? t.openToAll : t.closed}
          </span>
          <motion.span
            animate={{ rotate: expanded ? 180 : 0 }}
            transition={SPRING_SMOOTH}
            className="w-7 h-7 rounded-full bg-[#003F2F]/6 text-[#003F2F] flex items-center justify-center"
          >
            <ChevronDown className="w-4 h-4" />
          </motion.span>
        </div>
      </BouncyButton>

      {/* Expandable 7-Day Table */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0, filter: 'blur(6px)' }}
            animate={{ height: 'auto', opacity: 1, filter: 'blur(0px)' }}
            exit={{ height: 0, opacity: 0, filter: 'blur(6px)' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-[#003F2F]/8"
          >
            <div className="px-3.5 py-2.5 space-y-1 bg-[#F8F6F0]/55">
              {days.map((day) => {
                const isToday = day.key === todayKey;
                const label = t.days[day.key];
                return (
                  <div
                    key={day.key}
                    className={`flex items-center justify-between px-3 py-1.5 text-xs transition-colors ${
                      isToday
                        ? 'rounded-2xl bg-[#003F2F] text-[#DFAF71] font-bold shadow-xs'
                        : 'text-[#66706B] font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-[78px]">
                      <span className="w-11">{label}</span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isToday ? 'bg-[#DFAF71]' : 'bg-[#003F2F]/20'
                        }`}
                      />
                    </div>
                    <div className="flex-1 text-end">
                      {day.closed ? (
                        <span className={isToday ? 'text-[#DFAF71]/80' : 'text-[#66706B]/65'}>
                          {t.closed}
                        </span>
                      ) : (
                        <span
                          dir="ltr"
                          className={isToday ? 'text-white font-bold' : 'text-[#003F2F]/85'}
                        >
                          {day.open} — {day.close}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
