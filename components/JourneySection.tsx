import { SEASON_ICONS } from '@/components/categoryIcons';
import { SeasonScene } from '@/components/SeasonScene';
import type { Journey } from '@/lib/journey';
import { SEASON_LABELS, type CustomerProfile } from '@/lib/types';

/** Past purchases, folded away. What changed since then is told at the top of the page. */
export function JourneySection({
  customer,
  journey,
}: {
  customer: CustomerProfile;
  journey: Journey;
}) {
  return (
    <section
      aria-label={`הקניות הקודמות של ${customer.babyName}`}
      className="relative overflow-hidden rounded-panel bg-powder ring-1 ring-inset ring-powder-line px-5 py-3 sm:px-8"
    >
      <SeasonScene season={journey.toSeasonKey} />
      <details className="relative">
        <summary className="inline-flex min-h-11 items-center text-base font-bold text-brand">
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
