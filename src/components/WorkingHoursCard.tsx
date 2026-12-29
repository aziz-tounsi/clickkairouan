import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { AppLang, StoreConfig, WeeklyDayHour } from '../types';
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
      className={`rounded-[28px] bg-white/95 border border-[#003F2F]/8 shadow-[0_12px_34px_rgba(0,35,25,0.06)] ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      {/* Top Row matching reference screenshot */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#003F2F]/8">
        <h3 className="text-base sm:text-lg font-extrabold text-[#121715] tracking-tight">
          {t.openingHoursTitle}
        </h3>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold ${
            isTodayOpen
              ? 'bg-[#003F2F]/[0.06] text-[#121715]'
              : 'bg-[#6A1413]/10 text-[#6A1413]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isTodayOpen ? 'bg-[#121715]' : 'bg-[#6A1413]'
            }`}
          />
          {isTodayOpen ? t.openToAll : t.closed}
        </span>
      </div>

      {/* 7-Day Rows */}
      <div className="pt-2.5 space-y-1">
        {days.map((day) => {
          const isToday = day.key === todayKey;
          const label = t.days[day.key];
          return (
            <div
              key={day.key}
              className={`flex items-center justify-between px-3 transition-colors ${
                compact ? 'py-1.5 text-xs' : 'py-2 text-sm'
              } ${
                isToday
                  ? 'rounded-2xl bg-[#003F2F]/[0.05] text-[#121715] font-bold'
                  : 'text-[#66706B] font-medium'
              }`}
            >
              <div className="flex items-center gap-3 min-w-[82px]">
                <span className="w-10">{label}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isToday ? 'bg-[#121715]' : 'bg-[#003F2F]/18'
                  }`}
                />
              </div>

              <div className="flex-1 text-start ps-2">
                {day.closed ? (
                  <span className="text-[#66706B]/60 font-medium">{t.closed}</span>
                ) : (
                  <span dir="ltr" className={isToday ? 'text-[#121715] font-bold' : 'text-[#121715]/85'}>
                    {day.open} — {day.close}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
};
