import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

const THRESHOLD = 72;
const MAX_PULL = 132;
const RESISTANCE = 120;

function rubberBand(rawDistance: number): number {
  if (rawDistance <= 0) return 0;
  return MAX_PULL * (1 - Math.exp(-rawDistance / RESISTANCE));
}

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const [pullOffset, setPullOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);

  const triggerRefresh = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setIsRefreshing(true);
    setPullOffset(58);
    try {
      await Promise.all([
        onRefresh(),
        new Promise((resolve) => setTimeout(resolve, 480)),
      ]);
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
      setPullOffset(0);
      pullRef.current = 0;
    }
  }, [onRefresh]);

  useEffect(() => {
    const canStartPull = (target: EventTarget | null) => {
      if (refreshingRef.current) return false;
      if (window.scrollY > 1) return false;
      if (target instanceof HTMLElement) {
        if (target.closest('[role="dialog"], aside, input, textarea, select')) {
          return false;
        }
        let el: HTMLElement | null = target;
        while (el && el !== document.body) {
          if (el.scrollTop > 0) return false;
          el = el.parentElement;
        }
      }
      return true;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!canStartPull(e.target) || e.touches.length !== 1) return;
      startYRef.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null) return;
      if (window.scrollY > 1) {
        startYRef.current = null;
        if (pullRef.current > 0) {
          pullRef.current = 0;
          setPullOffset(0);
          setIsDragging(false);
        }
        return;
      }
      const delta = e.touches[0].clientY - startYRef.current;
      if (delta > 6) {
        setIsDragging(true);
        const damped = rubberBand(delta);
        pullRef.current = damped;
        setPullOffset(damped);
        if (e.cancelable) e.preventDefault();
      } else if (delta <= 0 && pullRef.current > 0) {
        pullRef.current = 0;
        setPullOffset(0);
        setIsDragging(false);
      }
    };

    const finishGesture = () => {
      if (startYRef.current === null) return;
      startYRef.current = null;
      setIsDragging(false);
      if (pullRef.current >= THRESHOLD) {
        void triggerRefresh();
      } else {
        pullRef.current = 0;
        setPullOffset(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', finishGesture, { passive: true });
    window.addEventListener('touchcancel', finishGesture, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', finishGesture);
      window.removeEventListener('touchcancel', finishGesture);
    };
  }, [triggerRefresh]);

  const progress = Math.min(1, pullOffset / THRESHOLD);
  const readyToRelease = pullOffset >= THRESHOLD;
  const visible = pullOffset > 4 || isRefreshing;

  return (
    <div className="relative flex-1 flex flex-col min-w-0">
      {/* Rubber-band refresh indicator */}
      <div
        aria-live="polite"
        className="pointer-events-none absolute left-0 right-0 top-1 z-40 flex justify-center"
        style={{
          opacity: visible ? Math.min(1, progress * 1.15) : 0,
          transform: `translate3d(0, ${Math.max(-24, pullOffset - 48)}px, 0) scale(${
            0.85 + progress * 0.15
          })`,
          transition: isDragging
            ? 'none'
            : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
        }}
      >
        <div className="glass-panel-strong flex items-center gap-2 rounded-full border border-[var(--border-gold)] px-3.5 py-2 shadow-lg">
          <RefreshCw
            className={`h-4 w-4 text-yellow-700 dark:text-yellow-400 ${
              isRefreshing ? 'animate-spin' : ''
            }`}
            style={
              !isRefreshing
                ? { transform: `rotate(${Math.round(progress * 260)}deg)` }
                : undefined
            }
          />
          <span className="text-[11px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {isRefreshing
              ? 'Memperbarui data...'
              : readyToRelease
              ? 'Lepas untuk menyegarkan'
              : 'Tarik untuk menyegarkan'}
          </span>
        </div>
      </div>

      {/* Rubber-band content transform */}
      <div
        className="flex-1 flex flex-col min-w-0"
        style={{
          transform: pullOffset > 0 ? `translate3d(0, ${pullOffset}px, 0)` : undefined,
          transition: isDragging
            ? 'none'
            : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: pullOffset > 0 ? 'transform' : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}
