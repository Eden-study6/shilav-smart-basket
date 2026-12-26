'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { SIZE_BANDS } from '@/lib/sizeBands';
import type { GrowthProjection, SizeCode } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Circles grow along the path, starting at a 44px touch target. */
const diameter = (index: number): number => 44 + index * 3;

/**
 * The sizes as circles that grow along the path. It opens centred on the child's
 * current size, with at least four sizes to each side, and slides with the arrows,
 * a swipe or the keyboard. Picking a circle rebuilds the basket for that size.
 */
export function GrowthPath({
  babyName,
  growth,
  targetSize,
  notice,
  onApplySize,
}: {
  babyName: string;
  growth: GrowthProjection;
  targetSize: SizeCode;
  notice: string | null;
  onApplySize: (size: SizeCode) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  const [edges, setEdges] = useState({ atSmallest: false, atLargest: false });

  const updateEdges = useCallback(() => {
    const element = track.current;
    if (!element) return;
    // In a right-to-left scroller the offset starts at 0 and goes negative.
    const offset = Math.abs(element.scrollLeft);
    const max = element.scrollWidth - element.clientWidth;
    setEdges({ atSmallest: offset <= 2, atLargest: offset >= max - 2 });
  }, []);

  useEffect(() => {
    const element = track.current;
    const button = current.current;
    if (!element || !button) return;
    const box = element.getBoundingClientRect();
    const target = button.getBoundingClientRect();
    element.scrollLeft += target.left + target.width / 2 - (box.left + box.width / 2);
    updateEdges();
  }, [babyName, growth.currentSize, updateEdges]);

  useEffect(() => {
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [updateEdges]);

  /** `1` moves toward larger sizes, which sit to the left. */
  const slide = (direction: 1 | -1) => {
    const element = track.current;
    if (!element) return;
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({
      left: -direction * element.clientWidth * 0.6,
      behavior: isCalm ? 'auto' : 'smooth',
    });
  };

  return (
    <section
      aria-labelledby="growth-title"
      className="rounded-panel bg-white ring-1 ring-line p-5 sm:p-8"
    >
      <h2 id="growth-title" className="text-xl font-bold sm:text-2xl">
        בחר מידה לעדכון הסל
      </h2>
      <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-muted">
        {growth.explanation}
      </p>

      <div
        ref={track}
        onScroll={updateEdges}
        className="-mx-5 mt-4 overflow-x-auto px-5 pb-2 pt-9 [scrollbar-width:none] sm:-mx-8 sm:px-8"
      >
        <div
          role="group"
          aria-label="בחירת מידה לסל"
          className="relative flex w-max min-w-full items-end justify-between gap-3.5"
        >
          <span
            className="absolute inset-x-4 bottom-14 h-1.5 rounded-full bg-brand-tint"
            aria-hidden
          />
          {SIZE_BANDS.map((band, index) => {
            const isTarget = band.code === targetSize;
            const isNow = band.code === growth.currentSize;
            const isOwned = growth.ownedSizes.includes(band.code);
            const isWordCode = band.code.length > 3 || band.code === 'SNB';
            return (
              <button
                key={band.code}
                ref={isNow ? current : undefined}
                type="button"
                aria-pressed={isTarget}
                aria-label={[
                  band.label,
                  ...(isNow ? [`המידה של ${babyName} עכשיו`] : []),
                  ...(isOwned ? ['כבר נרכשה'] : []),
                ].join(', ')}
                onClick={() => onApplySize(band.code)}
                className="group relative flex shrink-0 flex-col items-center rounded-3xl"
              >
                {isNow && (
                  <span className="absolute -top-8 rounded-full bg-past-tint px-3 py-0.5 text-xs font-bold text-past">
                    עכשיו
                  </span>
                )}
                <span
                  style={{ width: diameter(index), height: diameter(index) }}
                  className={cn(
                    'size-ball relative grid place-items-center rounded-full font-display font-bold ring-4 ring-white transition-colors',
                    isTarget && 'size-ball-chosen',
                    band.code.length > 4 && band.code !== '50-56'
                      ? 'text-[0.6875rem] tracking-tight'
                      : isWordCode
                        ? 'text-xs'
                        : 'text-lg',
                    isTarget
                      ? 'bg-brand text-white'
                      : isOwned || isNow
                        ? 'bg-past-tint text-past group-hover:bg-brand-tint'
                        : 'bg-muted text-ink group-hover:bg-brand-tint',
                  )}
                >
                  <span className="ltr-nums">{band.code}</span>
                  {isOwned && (
                    <span className="absolute -end-1 -top-1 grid size-5 place-items-center rounded-full bg-white text-brand ring-1 ring-line">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'mt-3 h-10 whitespace-nowrap text-center text-xs leading-4',
                    isTarget && 'font-bold text-brand',
                  )}
                >
                  <span className="block">{band.short[0]}</span>
                  {band.short[1]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <SlideButton isDisabled={edges.atSmallest} onClick={() => slide(-1)}>
          <ArrowRight className="size-5" aria-hidden />
          <span className="max-sm:sr-only">מידות קטנות יותר</span>
        </SlideButton>
        <SlideButton isDisabled={edges.atLargest} onClick={() => slide(1)}>
          <span className="max-sm:sr-only">מידות גדולות יותר</span>
          <ArrowLeft className="size-5" aria-hidden />
        </SlideButton>
      </div>

      <div aria-live="polite">
        {notice && (
          <p className="mt-4 rounded-3xl bg-quiet-tint px-5 py-3.5 text-sm">{notice}</p>
        )}
      </div>
    </section>
  );
}

function SlideButton({
  isDisabled,
  onClick,
  children,
}: {
  isDisabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      className="flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-white px-3.5 text-sm font-bold text-ink ring-1 ring-inset ring-control transition-colors hover:bg-muted disabled:bg-muted disabled:text-ink-muted disabled:ring-line sm:px-5"
    >
      {children}
    </button>
  );
}
