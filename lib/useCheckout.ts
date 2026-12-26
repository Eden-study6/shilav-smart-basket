'use client';

import { useState } from 'react';
import { checkLive } from './liveCheck';
import { cartLink } from './shilavCatalog';
import type { BasketItem, GeneratedBasket } from './types';

export interface CheckoutOutcome {
  /** One line per item that is not as shown. */
  problems: string[];
  /** Cart with whatever can still be ordered, offered when something changed. */
  link: string | null;
  linkCount: number;
}

export interface Checkout {
  start: () => Promise<void>;
  isRunning: boolean;
  /** Set only when something stopped the parent; `null` after any later change. */
  outcome: CheckoutOutcome | null;
}

const toCart = (items: BasketItem[]): string =>
  cartLink(
    items.flatMap((item) =>
      item.selectedVariant
        ? [{ variantId: item.selectedVariant.id, quantity: item.quantity }]
        : [],
    ),
  );

/**
 * Sends the whole basket to Shilav's own cart, where payment happens. Prices and stock
 * are read again first, silently: the parent hears about it only when something changed.
 */
export function useCheckout(basket: GeneratedBasket): Checkout {
  const [isRunning, setIsRunning] = useState(false);
  const [last, setLast] = useState<(CheckoutOutcome & { itemsKey: string }) | null>(null);
  const itemsKey = basket.items
    .map((item) => `${item.product.id}:${item.selectedVariant?.id ?? ''}:${item.quantity}`)
    .join('|');

  const start = async () => {
    const withoutSize = basket.items.filter((item) => !item.selectedVariant);
    if (withoutSize.length > 0) {
      const problems = withoutSize.map(({ product }) => `${product.name}: נשאר לבחור מידה.`);
      setLast({ itemsKey, problems, link: null, linkCount: 0 });
      return;
    }

    // Opened inside the click so browsers do not treat it as a pop-up.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    setLast(null);
    setIsRunning(true);
    const checks = await Promise.all(
      basket.items.map(async (item) => ({
        item,
        check: await checkLive(item.product, item.selectedVariant),
      })),
    );
    setIsRunning(false);

    // When the store could not be asked, checkout goes on: its cart shows price and stock.
    const problems = checks.flatMap(({ item, check }) =>
      check.status === 'ok' || check.status === 'failed'
        ? []
        : [`${item.product.name}: ${check.message}`],
    );
    if (tab && problems.length === 0) {
      tab.location.href = toCart(basket.items);
      return;
    }
    tab?.close();
    const orderable = checks
      .filter(({ check }) => check.status !== 'sold_out')
      .map(({ item }) => item);
    setLast({
      itemsKey,
      problems,
      link: orderable.length > 0 ? toCart(orderable) : null,
      linkCount: orderable.length,
    });
  };

  return { start, isRunning, outcome: last?.itemsKey === itemsKey ? last : null };
}
