'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SIZE_BANDS } from '@/lib/sizeBands';
import type { GrowthProjection, SizeCode } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Marks rise along the ruler, the way a child's height climbs the door frame. */
const markHeight = (index: number): number => 10 + index * 3;

/**
 * The sizes as marks on a height ruler. It opens centred on the child's current size
 * and slides with the arrows, a swipe or the keyboard. Picking a mark rebuilds the
 * basket for that size.
 */
export function GrowthPath({
  babyName,
  growth,
  targetSize,
  notice,
  onApplySize,
  children,
}: {
  babyName: string;
  growth: GrowthProjection;
  targetSize: SizeCode;
  notice: string | null;
  onApplySize: (size: SizeCode) => void;
  /** Quiet context below the ruler. */
  children?: ReactNode;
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
    <section aria-labelledby="growth-title" className="mt-16 sm:mt-24">
      <div className="flex items-start justify-between gap-6">
        <h2 id="growth-title" className="text-xl font-medium sm:text-3xl">
          בחר מידה לעדכון הסל
        </h2>
        <div className="flex shrink-0 gap-1">
          <SlideButton
            label="מידות קטנות יותר"
            isDisabled={edges.atSmallest}
            onClick={() => slide(-1)}
          >
            <ArrowRight className="size-5" aria-hidden />
          </SlideButton>
          <SlideButton
            label="מידות גדולות יותר"
            isDisabled={edges.atLargest}
            onClick={() => slide(1)}
          >
            <ArrowLeft className="size-5" aria-hidden />
          </SlideButton>
        </div>
      </div>
      <p className="mt-2 max-w-prose text-base leading-relaxed text-ink-muted">
        {growth.explanation}
      </p>

      <div ref={track} onScroll={updateEdges} className="rail rail-in-column mt-4">
        <div
          role="group"
          aria-label="בחירת מידה לסל"
          className="flex w-max min-w-full items-end"
        >
          {SIZE_BANDS.map((band, index) => {
            const isTarget = band.code === targetSize;
            const isNow = band.code === growth.currentSize;
            const isOwned = growth.ownedSizes.includes(band.code);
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
                className="group flex w-[4.5rem] shrink-0 flex-col items-center text-center"
              >
                <span className="h-5 text-xs font-medium text-past">
                  {isNow ? 'עכשיו' : isOwned ? 'קניתם' : ''}
                </span>
                <span
                  className={cn(
                    'ltr-nums grid h-11 place-items-center rounded-full px-3 font-display transition-colors',
                    band.code.length > 3 ? 'text-sm' : 'text-lg',
                    isTarget
                      ? 'bg-brand font-medium text-white'
                      : isOwned
                        ? 'text-past group-hover:bg-white'
                        : 'text-ink group-hover:bg-white group-hover:text-brand',
                  )}
                >
                  {band.code}
                </span>
                <span
                  className={cn(
                    'mt-2 w-0.5 rounded-t-full transition-colors',
                    isTarget ? 'bg-brand' : 'bg-field/50 group-hover:bg-brand',
                  )}
                  style={{ height: markHeight(index) }}
                  aria-hidden
                />
                <span
                  className={cn(
                    'h-12 w-full border-t-2 border-field/50 pt-1.5 text-xs leading-4',
                    isTarget ? 'font-semibold text-brand' : 'text-ink-muted',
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

      <div aria-live="polite">
        {notice && <p className="mt-4 rounded-2xl bg-white px-5 py-3.5 text-sm">{notice}</p>}
      </div>
      {children}
    </section>
  );
}

function SlideButton({
  label,
  isDisabled,
  onClick,
  children,
}: {
  label: string;
  isDisabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={isDisabled}
      className="grid size-11 place-items-center rounded-full text-brand transition-colors hover:bg-white disabled:text-ink-muted disabled:opacity-40"
    >
      {children}
    </button>
  );
}
