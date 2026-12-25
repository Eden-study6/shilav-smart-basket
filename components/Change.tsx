import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { SEASON_ICONS } from '@/components/categoryIcons';
import type { Season } from '@/lib/types';
import { cn } from '@/lib/utils';

/** "Before" in white, "now" in crimson: a size or a season that changed. */
function Change({
  label,
  from,
  to,
  isSmall,
  isSeason = false,
}: {
  label: string;
  from: ReactNode;
  to: ReactNode;
  isSmall: boolean;
  /** The season wears its own colour; a size goes from it to the brand. */
  isSeason?: boolean;
}) {
  const pill = cn(
    'flex items-center gap-1.5 rounded-full font-display font-bold',
    isSmall ? 'px-3 py-1 text-sm' : 'px-2.5 py-1.5 text-sm sm:px-4 sm:py-2 sm:text-lg',
  );
  return (
    <span className="flex items-center gap-1.5">
      <span className="sr-only">{label}: </span>
      {from && (
        <>
          <span
            className={cn(
              pill,
              'ring-1 ring-inset',
              isSeason ? 'bg-white ring-line' : 'bg-season ring-season-line',
            )}
          >
            {from}
          </span>
          <ArrowLeft className="size-4 text-brand" aria-label="ועכשיו" />
        </>
      )}
      <span
        className={cn(
          pill,
          isSeason ? 'bg-season ring-1 ring-inset ring-season-line' : 'bg-brand text-white',
          !isSmall && !isSeason && 'size-ball',
        )}
      >
        {to}
      </span>
    </span>
  );
}

export function SizeChange({
  from,
  to,
  isSmall = false,
}: {
  from: string | null;
  to: string;
  isSmall?: boolean;
}) {
  return (
    <Change
      label="מידה"
      isSmall={isSmall}
      from={from && <span className="ltr-nums">{from}</span>}
      to={
        <>
          {!from && 'מידה'} <span className="ltr-nums">{to}</span>
        </>
      }
    />
  );
}

export function SeasonChange({
  from,
  to,
  fromKey,
  toKey,
  isSmall = false,
}: {
  from: string | null;
  to: string;
  fromKey?: Season | null;
  toKey?: Season;
  isSmall?: boolean;
}) {
  const FromIcon = fromKey ? SEASON_ICONS[fromKey] : null;
  const ToIcon = toKey ? SEASON_ICONS[toKey] : null;
  return (
    <Change
      label="עונה"
      isSeason
      isSmall={isSmall}
      from={
        from && (
          <>
            {FromIcon && <FromIcon className="size-4" aria-hidden />}
            {from}
          </>
        )
      }
      to={
        <>
          {ToIcon && <ToIcon className="size-4" aria-hidden />}
          {to}
        </>
      }
    />
  );
}
