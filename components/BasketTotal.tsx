'use client';

import { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { CountUp } from '@/components/CountUp';
import { checkLive, type LiveCheck } from '@/lib/liveCheck';
import { cartLink } from '@/lib/shilavCatalog';
import { FREE_SHIPPING_FROM, SHIPPING_PRICE } from '@/lib/shipping';
import type { BasketItem, GeneratedBasket } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

type Action = 'verify' | 'checkout';

interface Outcome {
  /** One line per item that is not as shown. */
  problems: string[];
  /** Cart with whatever can still be ordered, offered when something changed. */
  link: string | null;
  linkCount: number;
}

const toCart = (items: BasketItem[]): string =>
  cartLink(
    items.flatMap((item) =>
      item.selectedVariant
        ? [{ variantId: item.selectedVariant.id, quantity: item.quantity }]
        : [],
    ),
  );

/** Read every line fresh from the store. */
const checkItems = (
  items: BasketItem[],
): Promise<Array<{ item: BasketItem; check: LiveCheck }>> =>
  Promise.all(
    items.map(async (item) => ({
      item,
      check: await checkLive(item.product, item.selectedVariant),
    })),
  );

/**
 * Sticky total with two actions: re-check prices and stock, or send the whole
 * basket to Shilav's own cart. Payment always happens on their site.
 */
export function BasketTotal({ basket }: { basket: GeneratedBasket }) {
  const [running, setRunning] = useState<Action | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const withoutSize = basket.items.filter((item) => !item.selectedVariant);

  const run = async (action: Action) => {
    if (action === 'checkout' && withoutSize.length > 0) {
      setOutcome({
        problems: withoutSize.map(
          (item) => `${item.product.name}: צריך לבחור מידה בכרטיס המוצר.`,
        ),
        link: null,
        linkCount: 0,
      });
      return;
    }

    // Opened inside the click so browsers do not treat it as a pop-up.
    const tab = action === 'checkout' ? window.open('', '_blank') : null;
    if (tab) tab.opener = null;
    setOutcome(null);
    setRunning(action);
    const checks = await checkItems(basket.items);
    setRunning(null);

    const problems = checks.flatMap(({ item, check }) =>
      check.status === 'ok' ? [] : [`${item.product.name}: ${check.message}`],
    );
    if (tab && problems.length === 0) {
      tab.location.href = toCart(basket.items);
      return;
    }
    tab?.close();

    const orderable = checks
      .filter(({ check }) => check.status === 'ok' || check.status === 'changed')
      .map(({ item }) => item);
    const offerLink = action === 'checkout' && orderable.length > 0;
    setOutcome({
      problems,
      link: offerLink ? toCart(orderable) : null,
      linkCount: orderable.length,
    });
  };

  const hasFreeShipping = basket.totalPrice >= FREE_SHIPPING_FROM;

  return (
    <section
      aria-label="סיכום הסל"
      className="sticky bottom-3 z-30 mx-auto max-w-3xl rounded-[2rem] bg-white p-3 shadow-[0_10px_34px_-6px_rgba(31,27,28,0.28)] ring-1 ring-line"
    >
      <div role="status">
        {outcome && (
          <div className="max-h-40 overflow-y-auto px-3 pb-3 pt-1 text-sm leading-relaxed">
            {outcome.problems.length > 0 ? (
              <ul className="text-brand">
                {outcome.problems.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              !outcome.link && <p>כל הפריטים במלאי והמחירים מעודכנים.</p>
            )}
            {outcome.link && (
              <a
                href={outcome.link}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block font-bold text-brand underline underline-offset-4"
              >
                {outcome.linkCount === basket.items.length
                  ? 'להמשיך לסל באתר שילב'
                  : `להמשיך לשילב עם ${outcome.linkCount} מתוך ${basket.items.length} הפריטים`}
              </a>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="px-3">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span>
              סה״כ{' '}
              <span
                data-testid="total"
                className="ltr-nums font-display text-xl font-bold text-ink"
              >
                <CountUp value={basket.totalPrice} />
              </span>
            </span>
          </p>
          <p
            className={cn(
              'mt-0.5 text-xs',
              hasFreeShipping ? 'font-medium text-trust' : 'text-ink-muted',
            )}
          >
            {hasFreeShipping ? 'המשלוח חינם' : `ועוד ${formatPrice(SHIPPING_PRICE)} משלוח`}
          </p>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button
            type="button"
            onClick={() => run('verify')}
            disabled={running !== null}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-tint px-4 text-sm font-bold text-brand transition-colors hover:bg-brand-tint-hover disabled:opacity-70"
          >
            <RefreshCw
              className={cn('hidden size-4 sm:block', running === 'verify' && 'animate-spin')}
              aria-hidden
            />
            {running === 'verify' ? 'בודקים…' : 'בדיקת מחיר ומלאי'}
          </button>
          <button
            type="button"
            onClick={() => run('checkout')}
            disabled={running !== null}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-white shadow-[0_8px_18px_-6px_rgba(143,21,54,0.6)] transition-colors hover:bg-brand-dark disabled:opacity-70 sm:px-6"
          >
            {running === 'checkout' ? (
              'מכינים את הסל…'
            ) : (
              <span className="whitespace-nowrap">
                <span className="max-sm:hidden">הכול </span>לסל ולתשלום בשילב
              </span>
            )}
            <ExternalLink className="hidden size-4 sm:block" aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}
