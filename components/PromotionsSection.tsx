'use client';

import { useRef } from 'react';
import { CardRail } from '@/components/CardRail';
import { Garment } from '@/components/Garment';
import { ExternalLink, Plus } from 'lucide-react';
import {
  dealsFor,
  promotedInBasket,
  promotionsNow,
  type Deal,
  type Promotion,
} from '@/lib/promotions';
import { sizeName } from '@/lib/engine';
import type { CustomerProfile, GeneratedBasket, Product } from '@/lib/types';
import { formatPrice } from '@/lib/utils';

/**
 * Shilav's running promotions, in this child's size. Kept apart from the basket, whose
 * story is growth and season. The store applies the discount, so prices are shown before it.
 */
export function PromotionsSection({
  promotions,
  customer,
  basket,
  catalog,
  now,
  onAdd,
}: {
  promotions: Promotion[];
  customer: CustomerProfile;
  basket: GeneratedBasket;
  catalog: Product[];
  now: Date;
  onAdd: (deal: Deal) => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const shown = promotionsNow(promotions, now)
    .map((promotion) => ({
      promotion,
      deals: dealsFor(promotion, customer, basket, catalog),
      already: promotedInBasket(promotion, basket),
    }))
    .filter(({ deals, already }) => deals.length > 0 || already > 0);
  if (shown.length === 0) return null;

  return (
    <section aria-labelledby="deals-title" className="mt-16 sm:mt-24">
      <h2
        ref={title}
        id="deals-title"
        tabIndex={-1}
        className="text-xl font-medium outline-none sm:text-3xl"
      >
        מבצעים של שילב במידה של {customer.babyName}
      </h2>
      {shown.map(({ promotion, deals, already }) => (
        <div key={promotion.handle} className="mt-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h3 className="font-display text-lg font-medium text-brand">{promotion.title}</h3>
            <a
              href={promotion.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand underline underline-offset-4"
            >
              לכל המבצע בשילב
              <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>
          <p className="max-w-4xl text-sm text-ink-muted">
            {already > 0 && (
              <span className="font-medium text-trust">
                {already === 1
                  ? 'פריט אחד בסל שלך כבר נכלל במבצע.'
                  : `${already} פריטים בסל שלך כבר נכללים במבצע.`}{' '}
              </span>
            )}
            המחירים כאן הם לפני ההנחה. המחיר הסופי ותנאי המבצע מופיעים באתר שילב.
          </p>
          <CardRail label={promotion.title} arrowsAt="6.25rem">
            {deals.map((deal) => (
              <li
                key={deal.product.id}
                className="flex w-[9.5rem] shrink-0 snap-start flex-col sm:w-44"
              >
                <Garment product={deal.product} sizes="176px" isDecorative />
                <span className="mt-3 block text-base leading-snug">{deal.product.name}</span>
                <span className="mb-3 mt-1 block">
                  <span className="ltr-nums font-display text-lg font-medium">
                    {formatPrice(deal.variant.price)}
                  </span>
                  <span className="block whitespace-nowrap text-sm text-ink-muted">
                    מידה{' '}
                    <span className="ltr-nums">
                      {sizeName(deal.product, deal.variant, basket.targetSize)}
                    </span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onAdd(deal);
                    // The card leaves the row, so keep keyboard users in this section.
                    title.current?.focus({ preventScroll: true });
                  }}
                  aria-label={`הוספה לסל: ${deal.product.name}`}
                  className="mt-auto flex min-h-12 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-brand bg-white text-base font-semibold text-brand transition-[background-color,color,transform] hover:bg-brand hover:text-white active:scale-[0.97]"
                >
                  <Plus className="size-4" aria-hidden />
                  לסל
                </button>
              </li>
            ))}
          </CardRail>
        </div>
      ))}
    </section>
  );
}
