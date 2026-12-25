import Image from 'next/image';
import { ExternalLink } from 'lucide-react';
import { KidPortrait } from '@/components/KidPortrait';
import { dealsFor, promotedInBasket, promotionsNow, type Promotion } from '@/lib/promotions';
import type { CustomerProfile, GeneratedBasket, Product } from '@/lib/types';

/** What each family sees from Shilav's promotions. Separate from the growth messages. */
export function PromotionsPanel({
  promotions,
  customers,
  baskets,
  catalog,
  now,
  onOpenBasket,
}: {
  promotions: Promotion[];
  customers: CustomerProfile[];
  baskets: Map<string, GeneratedBasket>;
  catalog: Product[];
  now: Date;
  onOpenBasket: (customerId: string) => void;
}) {
  const current = promotionsNow(promotions, now);
  if (current.length === 0) {
    return (
      <p className="rounded-panel bg-white ring-1 ring-line p-10 text-center text-base">
        לא מצאנו כרגע באתר שילב מבצע שמתאים לעונה.
      </p>
    );
  }
  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-base leading-relaxed">
        המבצעים נקראים מהתפריט של אתר שילב ומופיעים בתחתית הסל של כל משפחה, במידה של הילד. הם לא
        נכנסים להודעת הגדילה.
      </p>
      {current.map((promotion) => (
        <section
          key={promotion.handle}
          aria-label={promotion.title}
          className="rounded-panel bg-white ring-1 ring-line p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <h2 className="text-2xl font-bold text-brand-dark">{promotion.title}</h2>
            <a
              href={promotion.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center gap-1.5 text-sm font-bold underline underline-offset-4"
            >
              למבצע באתר שילב
              <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {customers.map((customer) => {
              const basket = baskets.get(customer.id);
              if (!basket) return null;
              const deals = dealsFor(promotion, customer, basket, catalog);
              const already = promotedInBasket(promotion, basket);
              return (
                <li key={customer.id}>
                  <button
                    type="button"
                    onClick={() => onOpenBasket(customer.id)}
                    className="flex w-full items-center gap-3 rounded-full bg-cream p-1.5 pe-4 text-start transition-colors hover:bg-brand-tint"
                  >
                    <span className="size-14 shrink-0 overflow-hidden rounded-full bg-white">
                      <KidPortrait customer={customer} />
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block font-bold">
                        {customer.babyName}, מידה{' '}
                        <span className="ltr-nums">{basket.targetSize}</span>
                      </span>
                      <span className="mt-0.5 block text-sm">
                        {already} כבר בסל, עוד {deals.length} להצעה
                      </span>
                    </span>
                    <span
                      className="flex -space-x-3 space-x-reverse max-[359px]:hidden"
                      aria-hidden
                    >
                      {deals.slice(0, 3).map(({ product }) => (
                        <span
                          key={product.id}
                          className="relative block size-11 overflow-hidden rounded-full bg-white ring-2 ring-white"
                        >
                          {product.images[0] && (
                            <Image
                              src={product.images[0]}
                              alt=""
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          )}
                        </span>
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
