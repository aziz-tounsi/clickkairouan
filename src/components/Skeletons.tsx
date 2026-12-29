import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface ShimmerImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  wrapperClassName?: string;
  loadingClassName?: string;
  placeholderContent?: React.ReactNode;
}

export function ShimmerImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  loadingClassName = '',
  placeholderContent,
  loading = 'lazy',
  ...rest
}: ShimmerImageProps) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(
    src ? 'loading' : 'idle'
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!src) {
      setStatus('idle');
      return;
    }
    const el = imgRef.current;
    if (el && el.complete) {
      setStatus(el.naturalWidth > 0 ? 'loaded' : 'error');
      return;
    }
    setStatus('loading');
  }, [src]);

  const isLoaded = status === 'loaded';
  const showPlaceholder = !src || status === 'error';
  const isInlineWrapper =
    wrapperClassName.includes('inline-flex') || wrapperClassName.includes('inline-block');

  return (
    <span
      data-skeleton-loading={isLoaded ? 'false' : 'true'}
      className={`relative ${isInlineWrapper ? '' : 'block'} overflow-hidden ${wrapperClassName} ${
        !isLoaded ? loadingClassName : ''
      }`}
    >
      {!isLoaded && (
        <span
          aria-hidden="true"
          className="skeleton-shimmer absolute inset-0 rounded-[inherit]"
        />
      )}
      {showPlaceholder && placeholderContent && (
        <span
          aria-hidden="true"
          className="relative z-10 w-full h-full flex items-center justify-center"
        >
          {placeholderContent}
        </span>
      )}
      {src && status !== 'error' && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={loading}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`${className} transition-opacity duration-300 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          {...rest}
        />
      )}
    </span>
  );
}

export function HomeSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0.4 }}
      animate={{ opacity: 1 }}
      className="pb-36 max-w-2xl mx-auto px-4 pt-4 space-y-5"
      aria-busy="true"
      aria-label="Chargement du menu"
    >
      {/* Top Navbar Skeleton */}
      <div className="glass-card rounded-[28px] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full skeleton-shimmer" />
          <div className="space-y-1.5">
            <div className="w-24 h-3.5 rounded-full skeleton-shimmer" />
            <div className="w-32 h-2.5 rounded-full skeleton-shimmer" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full skeleton-shimmer" />
          <div className="w-9 h-9 rounded-full skeleton-shimmer" />
          <div className="w-16 h-9 rounded-full skeleton-shimmer" />
        </div>
      </div>

      {/* Quick Action Strip Skeleton (Wi-Fi / Waiter / Fidelity Card) */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="h-14 rounded-[20px] skeleton-shimmer" />
        <div className="h-14 rounded-[20px] skeleton-shimmer" />
        <div className="h-14 rounded-[20px] skeleton-shimmer" />
      </div>

      {/* Hero Promo Card Skeleton */}
      <div className="rounded-[28px] p-4 glass-card space-y-3">
        <div className="h-52 rounded-[22px] skeleton-shimmer" />
        <div className="flex items-center justify-between pt-1">
          <div className="space-y-2">
            <div className="w-40 h-5 rounded-full skeleton-shimmer" />
            <div className="w-56 h-3.5 rounded-full skeleton-shimmer" />
          </div>
          <div className="w-20 h-10 rounded-full skeleton-shimmer" />
        </div>
      </div>

      {/* Categories Strip Skeleton */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="w-28 h-5 rounded-full skeleton-shimmer" />
          <div className="w-16 h-4 rounded-full skeleton-shimmer" />
        </div>
        <div className="flex gap-3 overflow-hidden">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="shrink-0 w-20 flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full skeleton-shimmer" />
              <div className="w-14 h-3 rounded-full skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>

      {/* Bestseller Cards Skeleton */}
      <div className="space-y-3">
        <div className="w-36 h-5 rounded-full skeleton-shimmer" />
        <div className="grid grid-cols-2 gap-3.5">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="glass-card rounded-[24px] p-3 space-y-2.5">
              <div className="h-32 rounded-[18px] skeleton-shimmer" />
              <div className="w-3/4 h-4 rounded-full skeleton-shimmer" />
              <div className="w-1/2 h-3 rounded-full skeleton-shimmer" />
              <div className="flex items-center justify-between pt-1">
                <div className="w-16 h-4 rounded-full skeleton-shimmer" />
                <div className="w-8 h-8 rounded-full skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export function BrowseSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0.4 }}
      animate={{ opacity: 1 }}
      className="pb-36 max-w-2xl mx-auto px-4 pt-4 space-y-4"
      aria-busy="true"
      aria-label="Chargement de la carte"
    >
      {/* Top Bar Skeleton */}
      <div className="glass-card rounded-[26px] px-4 py-3 flex items-center justify-between gap-3">
        <div className="w-10 h-10 rounded-full skeleton-shimmer" />
        <div className="flex-1 h-10 rounded-full skeleton-shimmer" />
        <div className="w-10 h-10 rounded-full skeleton-shimmer" />
      </div>

      {/* Category Filter Pills Skeleton */}
      <div className="flex gap-2 overflow-hidden py-1">
        {[0, 1, 2, 3, 4].map((idx) => (
          <div key={idx} className="shrink-0 w-24 h-10 rounded-full skeleton-shimmer" />
        ))}
      </div>

      {/* Section Title Skeleton */}
      <div className="flex items-center justify-between pt-1">
        <div className="w-40 h-5 rounded-full skeleton-shimmer" />
        <div className="w-14 h-4 rounded-full skeleton-shimmer" />
      </div>

      {/* Menu Grid Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div key={idx} className="glass-card rounded-[24px] p-3 space-y-2.5">
            <div className="h-32 rounded-[18px] skeleton-shimmer" />
            <div className="w-4/5 h-4 rounded-full skeleton-shimmer" />
            <div className="w-3/5 h-3 rounded-full skeleton-shimmer" />
            <div className="flex items-center justify-between pt-1">
              <div className="w-16 h-4 rounded-full skeleton-shimmer" />
              <div className="w-9 h-9 rounded-full skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export function WalletSkeleton() {
  return (
    <div className="pb-32 max-w-md mx-auto px-4 pt-5 space-y-4" aria-busy="true">
      <div className="flex items-center justify-between">
        <div className="w-32 h-9 rounded-2xl skeleton-shimmer" />
        <div className="flex gap-2">
          <div className="w-10 h-10 rounded-full skeleton-shimmer" />
          <div className="w-10 h-10 rounded-full skeleton-shimmer" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-14 rounded-t-[24px] skeleton-shimmer" />
        <div className="h-14 rounded-t-[24px] skeleton-shimmer" />
        <div className="h-72 rounded-[26px] skeleton-shimmer" />
      </div>
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-5 space-y-4" aria-busy="true">
      <div className="glass-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="w-36 h-6 rounded-full skeleton-shimmer" />
          <div className="w-9 h-9 rounded-full skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-10 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      </div>

      <div className="flex gap-2.5">
        <div className="flex-1 h-11 rounded-full skeleton-shimmer" />
        <div className="w-32 h-11 rounded-full skeleton-shimmer" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div key={idx} className="glass-card rounded-[24px] p-4 flex items-center gap-3.5">
            <div className="w-16 h-16 rounded-2xl skeleton-shimmer shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="w-3/4 h-4 rounded-full skeleton-shimmer" />
              <div className="w-1/2 h-3 rounded-full skeleton-shimmer" />
              <div className="w-20 h-3.5 rounded-full skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

