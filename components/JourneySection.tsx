import { ArrowLeft, Leaf, Snowflake, Sun, type LucideIcon } from 'lucide-react';
import { SeasonScene } from '@/components/SeasonScene';
import type { Journey } from '@/lib/journey';
import { SEASON_LABELS, type CustomerProfile, type Season } from '@/lib/types';
import { cn } from '@/lib/utils';

const SEASON_ICONS: Record<Season, LucideIcon> = {
  winter: Snowflake,
  summer: Sun,
  transitional: Leaf,
  all_season: Leaf,
};

/** The two changes since the last purchase, above the purchases that show them. */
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
    <section aria-labelledby="journey-title">
      <h2 id="journey-title" className="text-2xl font-bold sm:text-3xl">
        מה השתנה מאז הקנייה האחרונה
      </h2>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-6">
        <div className="rounded-panel bg-blush p-6 sm:p-8">
          <h3 className="text-lg font-bold">{fromSize ? 'עברנו מידה' : 'המידה עכשיו'}</h3>
          <div className="mt-4 flex items-center gap-4">
            {fromSize && (
              <>
                <Bubble small>{fromSize}</Bubble>
                <ArrowLeft className="size-6 shrink-0 text-brand" aria-label="ועכשיו" />
              </>
            )}
            <Bubble>{toSize}</Bubble>
          </div>
          <p className="mt-4 text-base leading-relaxed">{journey.sizeText}</p>
        </div>

        <div className="relative overflow-hidden rounded-panel bg-[#dbe7ee] p-6 sm:p-8 [&>*:not(:first-child)]:relative">
          <SeasonScene season={toSeason} />
          <h3 className="text-lg font-bold">{fromSeason ? 'התחלפה העונה' : 'העונה עכשיו'}</h3>
          <div className="mt-4 flex items-center gap-4">
            {fromSeason && FromIcon && (
              <>
                <Bubble small label={SEASON_LABELS[fromSeason]}>
                  <FromIcon className="size-6" aria-hidden />
                </Bubble>
                <ArrowLeft className="size-6 shrink-0 text-brand" aria-label="ועכשיו" />
              </>
            )}
            <Bubble label={SEASON_LABELS[toSeason]}>
              <ToIcon className="size-8" aria-hidden />
            </Bubble>
          </div>
          <p className="mt-4 text-base leading-relaxed">{journey.seasonText}</p>
        </div>
      </div>

      <div className="mt-4 rounded-panel bg-white p-6 sm:mt-6 sm:p-8">
        <h3 className="text-lg font-bold">הקניות הקודמות של {customer.babyName}</h3>
        <p className="mt-1 text-sm text-ink-muted">היסטוריה לדוגמה, לא קניות אמיתיות.</p>
        <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {journey.purchases.map((group) => {
            const Icon = SEASON_ICONS[group.season];
            return (
              <li key={group.date} className="rounded-3xl bg-mist p-4">
                <p className="flex items-center gap-2 text-base font-bold">
                  <span className="grid size-9 place-items-center rounded-full bg-white text-brand">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <time dateTime={group.date}>{group.when}</time>
                  <span className="sr-only">, {SEASON_LABELS[group.season]}</span>
                </p>
                <ul className="mt-2.5 space-y-1 text-sm">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3">
                      <span>
                        {item.label}
                        {item.quantity > 1 && <span> ({item.quantity} יח׳)</span>}
                      </span>
                      {item.size && <span className="shrink-0">מידה {item.size}</span>}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** A round marker: smaller and pale for "before", large and crimson for "now". */
function Bubble({
  children,
  label,
  small = false,
}: {
  children: React.ReactNode;
  label?: string;
  small?: boolean;
}) {
  return (
    <span className="flex flex-col items-center gap-1.5 text-sm font-bold">
      <span
        className={cn(
          'ltr-nums grid place-items-center rounded-full font-display font-bold',
          small
            ? 'size-16 bg-white text-base text-ink'
            : 'size-20 bg-brand text-2xl text-white',
        )}
      >
        {children}
      </span>
      {label}
    </span>
  );
}
