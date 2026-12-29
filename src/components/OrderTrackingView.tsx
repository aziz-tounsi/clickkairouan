import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  CreditCard,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { LoyaltyMember, OrderRecord, StoreConfig } from '../types';
import { BouncyButton, SPRING_BOUNCY, SPRING_SMOOTH, formatDT } from './Bouncy';
import { fetchOrderById } from '../services/menuApi';

interface OrderTrackingViewProps {
  order: OrderRecord;
  store: StoreConfig;
  member: LoyaltyMember | null;
  pointsEarned?: number;
  onOrderUpdated: (order: OrderRecord) => void;
  onOpenWallet: () => void;
  onOpenWaiterCall: () => void;
  onNewOrder: () => void;
  onBackToMenu: () => void;
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  order,
  store,
  member,
  pointsEarned,
  onOrderUpdated,
  onOpenWallet,
  onOpenWaiterCall,
  onNewOrder,
  onBackToMenu,
}) => {
  const [liveOrder, setLiveOrder] = useState<OrderRecord>(order);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setLiveOrder(order);
  }, [order]);

  // Smooth tick every 150ms for asymptotic progress animation
  useEffect(() => {
    const startMs = new Date(liveOrder.createdAt).getTime() || Date.now();
    const tick = setInterval(() => {
      setElapsedSec(Math.max(0, (Date.now() - startMs) / 1000));
    }, 150);
    return () => clearInterval(tick);
  }, [liveOrder.createdAt]);

  // Live poll backend every 4 seconds for Kitchen / Barista status updates
  useEffect(() => {
    if (liveOrder.status === 'served') return;
    let active = true;
    const poll = async () => {
      const updated = await fetchOrderById(liveOrder.id);
      if (active && updated && updated.status !== liveOrder.status) {
        setLiveOrder(updated);
        onOrderUpdated(updated);
      }
    };
    const interval = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [liveOrder.id, liveOrder.status, onOrderUpdated]);

  // Smart asymptotic progress percentage: glides near completion while cooking, jumps to 100% when served!
  const smartProgress = useMemo(() => {
    if (liveOrder.status === 'served') return 100;
    if (liveOrder.status === 'preparing') {
      // Approaches 94% asymptotically
      return Math.min(94, 48 + 46 * (1 - Math.exp(-elapsedSec / 28)));
    }
    // Pending -> glides smoothly from 18% toward 52%
    return Math.min(52, 18 + 34 * (1 - Math.exp(-elapsedSec / 18)));
  }, [liveOrder.status, elapsedSec]);

  const statusMeta = useMemo(() => {
    if (liveOrder.status === 'served') {
      return {
        label: 'Prête & Servie',
        headline: 'Votre commande est prête !',
        subtitle:
          liveOrder.serviceMode === 'counter'
            ? 'Vous pouvez la récupérer au comptoir.'
            : `Elle arrive à votre Table ${liveOrder.tableNumber}. Bonne dégustation !`,
        stepIndex: 2,
      };
    }
    if (liveOrder.status === 'preparing') {
      return {
        label: 'Préparation en cours',
        headline: 'Nos baristas préparent votre pause',
        subtitle: 'Touche finale en cuisine… votre commande est presque prête.',
        stepIndex: 1,
      };
    }
    return {
      label: 'Reçue au comptoir',
      headline: 'Commande transmise à l’équipe',
      subtitle: 'Votre ticket est en file prioritaire au bar Click’airouan.',
      stepIndex: 0,
    };
  }, [liveOrder.status, liveOrder.serviceMode, liveOrder.tableNumber]);

  const steps = [
    { key: 'pending', title: 'Reçue', icon: Clock },
    { key: 'preparing', title: 'Préparation', icon: ChefHat },
    { key: 'served', title: 'Servie', icon: CheckCircle2 },
  ];

  return (
    <motion.div
      key="tracking-view"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={SPRING_SMOOTH}
      className="min-h-[100dvh] pb-24 max-w-xl mx-auto px-4 pt-5 space-y-5"
    >
      {/* Top Nav */}
      <div className="flex items-center justify-between">
        <BouncyButton
          onClick={onBackToMenu}
          className="px-4 py-2 rounded-full glass-card flex items-center gap-2 text-xs font-bold text-[#003F2F]"
        >
          <ArrowLeft className="w-4 h-4" />
          Menu
        </BouncyButton>

        <span className="px-3.5 py-1.5 rounded-full bg-[#003F2F] text-[#DFAF71] text-xs font-extrabold tracking-wide shadow-sm">
          #{liveOrder.orderNumber} ·{' '}
          {liveOrder.serviceMode === 'counter' ? 'Comptoir' : `Table ${liveOrder.tableNumber}`}
        </span>
      </div>

      {/* Main Frosted Tracker Card */}
      <div className="glass-card rounded-[32px] p-6 space-y-6 border border-[#003F2F]/10 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#61CE70]/20 text-[#003F2F] px-3 py-1 text-[11px] font-extrabold">
            <span
              className={`w-2 h-2 rounded-full ${
                liveOrder.status === 'served' ? 'bg-[#003F2F]' : 'bg-[#61CE70] animate-ping'
              }`}
            />
            {statusMeta.label}
          </span>
          <span className="text-xs font-mono-receipt text-[#66706B]">
            {Math.round(smartProgress)}%
          </span>
        </div>

        {/* Hero Animated Coffee / Check Emblem */}
        <div className="flex flex-col items-center text-center space-y-2 py-2">
          <motion.div
            animate={
              liveOrder.status === 'served'
                ? { scale: [1, 1.15, 1] }
                : { y: [0, -5, 0], rotate: [-2, 2, -2] }
            }
            transition={{ repeat: liveOrder.status === 'served' ? 0 : Infinity, duration: 2.6 }}
            className={`w-20 h-20 rounded-[26px] flex items-center justify-center shadow-xl ${
              liveOrder.status === 'served'
                ? 'bg-[#61CE70] text-[#003F2F] shadow-[#61CE70]/35'
                : 'bg-[#003F2F] text-[#DFAF71] shadow-[#003F2F]/25'
            }`}
          >
            {liveOrder.status === 'served' ? (
              <CheckCircle2 className="w-10 h-10 stroke-[2.2]" />
            ) : (
              <Coffee className="w-10 h-10 stroke-[1.9]" />
            )}
          </motion.div>
          <h1 className="font-serif-receipt text-3xl sm:text-4xl text-[#003F2F] leading-tight pt-1">
            {statusMeta.headline}
          </h1>
          <p className="text-xs sm:text-sm text-[#66706B] max-w-sm leading-relaxed">
            {statusMeta.subtitle}
          </p>
        </div>

        {/* Smart Asymptotic Liquid Progress Line */}
        <div className="space-y-3">
          <div className="h-3.5 rounded-full bg-[#003F2F]/10 p-0.5 overflow-hidden relative">
            <motion.div
              animate={{ width: `${smartProgress}%` }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full relative overflow-hidden"
              style={{
                background: 'linear-gradient(90deg, #003F2F 0%, #61CE70 60%, #DFAF71 100%)',
              }}
            >
              <div className="skeleton-shimmer absolute inset-0 opacity-60" />
            </motion.div>
          </div>

          {/* 3 Status Milestone Pills */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {steps.map((s, idx) => {
              const Icon = s.icon;
              const reached = idx <= statusMeta.stepIndex;
              const current = idx === statusMeta.stepIndex;
              return (
                <motion.div
                  key={s.key}
                  animate={current ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                  transition={{ repeat: current && liveOrder.status !== 'served' ? Infinity : 0, duration: 2 }}
                  className={`rounded-2xl p-2.5 flex flex-col items-center gap-1 border transition-colors ${
                    reached
                      ? 'bg-[#003F2F] text-white border-[#003F2F] shadow-md'
                      : 'bg-white/70 text-[#66706B] border-[#003F2F]/10'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${reached ? 'text-[#DFAF71]' : 'text-[#66706B]'}`} />
                  <span className="text-[11px] font-bold">{s.title}</span>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Loyalty Earned Highlight */}
        {(member || pointsEarned) && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING_BOUNCY}
            onClick={onOpenWallet}
            className="rounded-[22px] bg-gradient-to-r from-[#4A2D1E] to-[#003F2F] text-white p-3.5 flex items-center justify-between gap-3 cursor-pointer shadow-lg"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#DFAF71] text-[#003F2F] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#DFAF71]">
                  {pointsEarned ? `+${pointsEarned} pts & +1 Tampon ajoutés !` : 'Carte Fidélité'}
                </div>
                <p className="text-[11px] text-white/85">
                  {member
                    ? `${member.stamps}/10 tampons · ${member.points} points`
                    : 'Voir votre solde fidélité'}
                </p>
              </div>
            </div>
            <CreditCard className="w-4 h-4 text-[#DFAF71] shrink-0" />
          </motion.div>
        )}
      </div>

      {/* Order Summary + Quick Support Actions */}
      <div className="glass-card rounded-[28px] p-5 space-y-3 border border-[#003F2F]/8">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#66706B]">
            Détails ({liveOrder.items.length} article{liveOrder.items.length > 1 ? 's' : ''})
          </h2>
          <span className="text-sm font-extrabold text-[#003F2F]">
            {formatDT(liveOrder.total, store.currency)}
          </span>
        </div>

        <div className="space-y-1.5 text-xs text-[#003F2F]">
          {liveOrder.items.map((item) => (
            <div key={item.cartKey} className="flex items-center justify-between">
              <span className="font-medium truncate">
                {item.quantity}x {item.name}
                {item.variantLabel ? ` (${item.variantLabel})` : ''}
              </span>
              <span className="font-bold shrink-0">
                {formatDT(
                  (item.basePrice +
                    item.variantDelta +
                    item.extras.reduce((s, e) => s + e.price, 0)) *
                    item.quantity,
                  store.currency
                )}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <BouncyButton
            onClick={onOpenWaiterCall}
            className="py-3 px-3 rounded-full bg-[#6A1413]/10 text-[#6A1413] text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 border border-[#6A1413]/15 whitespace-nowrap"
          >
            <BellRing className="w-3.5 h-3.5 shrink-0" />
            Appeler serveur
          </BouncyButton>

          <BouncyButton
            onClick={onNewOrder}
            className="py-3 px-3 rounded-full bg-[#003F2F] text-white text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 shadow-md whitespace-nowrap"
          >
            <Utensils className="w-3.5 h-3.5 text-[#DFAF71] shrink-0" />
            Commander encore
          </BouncyButton>
        </div>
      </div>
    </motion.div>
  );
};
