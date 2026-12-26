'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { CardRail } from '@/components/CardRail';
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
    <section
      aria-labelledby="deals-title"
      className="rounded-panel bg-deals px-5 py-6 ring-1 ring-inset ring-deals-line sm:px-8"
    >
      <h2
        ref={title}
        id="deals-title"
        tabIndex={-1}
        className="outline-none text-xl font-bold sm:text-2xl"
      >
        מבצעים של שילב במידה של {customer.babyName}
      </h2>
      {shown.map(({ promotion, deals, already }) => (
        <div key={promotion.handle} className="mt-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h3 className="rounded-full bg-brand px-4 py-1.5 text-base font-bold text-white">
              {promotion.title}
            </h3>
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
          <p className="mt-1 text-sm text-ink-muted">
            {already > 0 && (
              <span className="font-medium text-trust">
                {already === 1
                  ? 'פריט אחד בסל שלך כבר נכלל במבצע.'
                  : `${already} פריטים בסל שלך כבר נכללים במבצע.`}{' '}
              </span>
            )}
            המחירים כאן הם לפני ההנחה. המחיר הסופי ותנאי המבצע מופיעים באתר שילב.
          </p>
          <CardRail label={promotion.title}>
            {deals.map((deal) => (
              <li
                key={deal.product.id}
                className="flex w-40 shrink-0 snap-start flex-col rounded-card bg-white p-2 sm:w-44"
              >
                <span className="relative block aspect-square overflow-hidden rounded-2xl bg-muted">
                  {deal.product.images[0] && (
                    <Image
                      src={deal.product.images[0]}
                      alt=""
                      fill
                      sizes="176px"
                      className="object-cover"
                    />
                  )}
                </span>
                <span className="mt-2 block px-1 text-sm leading-snug">
                  {deal.product.name}
                </span>
                <span className="mt-1 block px-1 pb-2 text-sm">
                  <strong className="ltr-nums">{formatPrice(deal.variant.price)}</strong>
                  <span className="block whitespace-nowrap">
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
                  className="mt-auto flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-brand bg-white text-sm font-bold text-brand transition-colors hover:bg-brand hover:text-white"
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
