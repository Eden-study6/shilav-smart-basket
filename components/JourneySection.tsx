import { ChevronDown } from 'lucide-react';
import { SEASON_ICONS } from '@/components/categoryIcons';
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
    <section aria-label={`הקניות הקודמות של ${customer.babyName}`} className="mt-8">
      <details>
        <summary className="inline-flex min-h-11 items-center gap-2 text-base font-medium text-ink-muted hover:text-brand">
          הקניות הקודמות של {customer.babyName} (לדוגמה)
          <ChevronDown
            className="chevron size-5 text-ink-muted transition-transform"
            aria-hidden
          />
        </summary>
        <p className="text-sm leading-relaxed">{journey.sizeText}</p>
        <ol className="rail rail-in-column mt-3 flex gap-8 pb-2">
          {journey.purchases.map((group) => {
            const Icon = SEASON_ICONS[group.season];
            return (
              <li key={group.date} className="w-52 shrink-0 text-sm">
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
