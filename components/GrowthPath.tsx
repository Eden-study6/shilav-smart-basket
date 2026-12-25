'use client';

import { Check } from 'lucide-react';
import { SIZE_BANDS } from '@/lib/sizeBands';
import type { GrowthProjection, SizeCode } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Circle diameters in px. They grow with the baby, and never fall below a 44px target. */
const DIAMETERS = [46, 50, 55, 60, 66, 72, 79, 86];

/**
 * The sizes as circles that grow along the path. Picking one rebuilds the basket,
 * so the baby's growth is both the picture and the control.
 */
export function GrowthPath({
  babyName,
  growth,
  targetSize,
  onApplySize,
}: {
  babyName: string;
  growth: GrowthProjection;
  targetSize: SizeCode;
  onApplySize: (size: SizeCode) => void;
}) {
  return (
    <section aria-labelledby="growth-title" className="rounded-panel bg-white p-5 sm:p-8">
      <h2 id="growth-title" className="text-xl font-bold sm:text-2xl">
        {babyName} על מסלול הגדילה
      </h2>
      <p className="mt-2 max-w-2xl text-base leading-relaxed">{growth.explanation}</p>

      <div className="-mx-5 mt-5 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8">
        <div
          role="group"
          aria-label="בחירת מידה לסל"
          className="relative flex w-max min-w-full items-end justify-between gap-3"
        >
          <span
            className="absolute inset-x-4 bottom-12 h-1.5 rounded-full bg-blush"
            aria-hidden
          />
          {SIZE_BANDS.map((band, index) => {
            const isTarget = band.code === targetSize;
            const isOwned = growth.ownedSizes.includes(band.code);
            const { minMonths, maxMonths } = band.ageRange;
            return (
              <button
                key={band.code}
                type="button"
                aria-pressed={isTarget}
                aria-label={`${band.label}${isOwned ? ', כבר נרכשה' : ''}`}
                onClick={() => onApplySize(band.code)}
                className="group relative flex shrink-0 flex-col items-center rounded-3xl"
              >
                <span
                  style={{ width: DIAMETERS[index], height: DIAMETERS[index] }}
                  className={cn(
                    'relative grid place-items-center rounded-full font-display font-bold ring-4 ring-white transition-colors',
                    index < 3 ? 'text-sm' : 'text-lg',
                    isTarget
                      ? 'bg-brand text-white'
                      : isOwned
                        ? 'bg-mint text-ink group-hover:bg-blush'
                        : 'bg-sand text-ink group-hover:bg-blush',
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
                    'mt-3 h-8 whitespace-nowrap text-center text-xs leading-4',
                    isTarget && 'font-bold text-brand',
                  )}
                >
                  <span className="ltr-nums block">
                    {minMonths}-{maxMonths}
                  </span>
                  חודשים
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-muted">
        בחרו עיגול כדי להתאים את הסל למידה אחרת. סימון וי מופיע על מידות שכבר נקנו.
      </p>
    </section>
  );
}
