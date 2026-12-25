import type { ReactNode } from 'react';
import { ArrowLeft, Leaf, Snowflake, Sun, type LucideIcon } from 'lucide-react';
import { SeasonScene } from '@/components/SeasonScene';
import type { Journey } from '@/lib/journey';
import { SEASON_LABELS, type CustomerProfile, type Season } from '@/lib/types';

const SEASON_ICONS: Record<Season, LucideIcon> = {
  winter: Snowflake,
  summer: Sun,
  transitional: Leaf,
  all_season: Leaf,
};

/** Size and season since the last purchase, in one strip; past purchases fold away. */
export function JourneySection({
  customer,
  journey,
}: {
  customer: CustomerProfile;
  journey: Journey;
}) {
  const { fromSize, toSize, fromSeason, toSeason } = journey;
  const FromIcon = fromSeason ? SEASON_ICONS[fromSeason] : null;
  const ToIcon = SEASON_ICONS[toSeason];

  return (
    <section
      aria-labelledby="journey-title"
      className="relative overflow-hidden rounded-panel bg-[#dbe7ee] px-5 py-4 sm:px-8"
    >
      <SeasonScene season={toSeason} />
      <div className="relative flex flex-wrap items-center gap-x-8 gap-y-3">
        <h2 id="journey-title" className="text-lg font-bold">
          מה השתנה מאז הקנייה האחרונה
        </h2>
        <Change
          from={fromSize && <span className="ltr-nums">{fromSize}</span>}
          to={<span className="ltr-nums">{toSize}</span>}
          label="מידה"
        />
        <Change
          from={FromIcon && <FromIcon className="size-4" aria-hidden />}
          to={<ToIcon className="size-5" aria-hidden />}
          label={
            fromSeason
              ? `מ${SEASON_LABELS[fromSeason]} ל${SEASON_LABELS[toSeason]}`
              : SEASON_LABELS[toSeason]
          }
        />
      </div>

      <details className="relative mt-1">
        <summary className="inline-flex min-h-11 items-center text-sm font-bold text-brand-dark">
          הקניות הקודמות של {customer.babyName} (לדוגמה)
        </summary>
        <p className="text-sm leading-relaxed">{journey.sizeText}</p>
        <ol className="mt-3 flex gap-3 overflow-x-auto pb-2">
          {journey.purchases.map((group) => {
            const Icon = SEASON_ICONS[group.season];
            return (
              <li key={group.date} className="w-56 shrink-0 rounded-3xl bg-white p-4 text-sm">
                <p className="flex items-center gap-2 font-bold">
                  <Icon className="size-4 text-brand" aria-hidden />
                  <time dateTime={group.date}>{group.when}</time>
                  <span className="sr-only">, {SEASON_LABELS[group.season]}</span>
                </p>
                <ul className="mt-1.5 space-y-0.5">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      {item.label}
                      {item.quantity > 1 && ` (${item.quantity} יח׳)`}
                      {item.size && `, מידה ${item.size}`}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </details>
    </section>
  );
}

/** "Before" in white, "now" in crimson. */
function Change({ from, to, label }: { from: ReactNode; to: ReactNode; label: string }) {
  return (
    <p className="flex items-center gap-2 font-display text-sm font-bold">
      {from && (
        <>
          <span className="grid h-10 min-w-10 place-items-center rounded-full bg-white px-2.5">
            {from}
          </span>
          <ArrowLeft className="size-4 text-brand" aria-label="ועכשיו" />
        </>
      )}
      <span className="grid h-11 min-w-11 place-items-center rounded-full bg-brand px-2.5 text-base text-white">
        {to}
      </span>
      <span className="font-sans">{label}</span>
    </p>
  );
}
