'use client';

import { useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { CountUp } from '@/components/CountUp';
import { ShippingProgress } from '@/components/ShippingProgress';
import { checkLive, type LiveCheck } from '@/lib/liveCheck';
import { cartLink } from '@/lib/shilavCatalog';
import { DELIVERY_DAYS, FREE_SHIPPING_FROM, SHIPPING_PRICE } from '@/lib/shipping';
import type { BasketItem, GeneratedBasket } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

type Action = 'verify' | 'checkout';

interface Outcome {
  /** The basket it was read for; any later change makes it stale. */
  itemsKey: string;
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
export function BasketTotal({
  basket,
  addedName,
  hasPromotion,
}: {
  basket: GeneratedBasket;
  /** Product that was just added from further down the page. */
  addedName: string | null;
  /** True when the store will take a promotion off some of these prices. */
  hasPromotion: boolean;
}) {
  const itemsKey = basket.items
    .map((item) => `${item.product.id}:${item.selectedVariant?.id ?? ''}:${item.quantity}`)
    .join('|');
  const [running, setRunning] = useState<Action | null>(null);
  const [lastOutcome, setOutcome] = useState<Outcome | null>(null);
  const outcome = lastOutcome?.itemsKey === itemsKey ? lastOutcome : null;
  const units = basket.items.reduce((sum, item) => sum + item.quantity, 0);
  const withoutSize = basket.items.filter((item) => !item.selectedVariant);

  const run = async (action: Action) => {
    if (action === 'checkout' && withoutSize.length > 0) {
      setOutcome({
        itemsKey,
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
      check.status === 'ok' || check.status === 'failed'
        ? []
        : [`${item.product.name}: ${check.message}`],
    );
    // Not knowing is not a problem with the product: say so once, and let the parent go on.
    const unchecked = checks.filter(({ check }) => check.status === 'failed').length;
    if (unchecked > 0) {
      const what =
        unchecked === checks.length
          ? 'את הסל'
          : unchecked === 1
            ? 'פריט אחד'
            : `${unchecked} פריטים`;
      problems.push(
        action === 'checkout'
          ? `לא הצלחנו לבדוק עכשיו ${what} מול שילב. אפשר להמשיך, והמחיר והמלאי יופיעו בסל שלהם.`
          : `לא הצלחנו לבדוק עכשיו ${what} מול שילב. כדאי לנסות שוב בעוד רגע.`,
      );
    }
    if (tab && problems.length === 0) {
      tab.location.href = toCart(basket.items);
      return;
    }
    tab?.close();

    const orderable = checks
      .filter(({ check }) => check.status !== 'sold_out')
      .map(({ item }) => item);
    const offerLink = action === 'checkout' && orderable.length > 0;
    setOutcome({
      itemsKey,
      problems,
      link: offerLink ? toCart(orderable) : null,
      linkCount: orderable.length,
    });
  };

  const hasFreeShipping = basket.totalPrice >= FREE_SHIPPING_FROM;

  return (
    <section
      id="basket-summary"
      tabIndex={-1}
      aria-label="סיכום הסל"
      className="z-30 rounded-[1.75rem] bg-white p-2.5 shadow-[0_14px_40px_-12px_rgba(90,30,45,0.32)] outline-none max-lg:sticky max-lg:bottom-3 max-lg:mx-auto max-lg:mt-8 max-lg:max-w-3xl sm:p-3 lg:sticky lg:top-6 lg:p-7"
    >
      <div role="status">
        {addedName && !outcome && (
          <div className="flex items-center justify-between gap-3 px-2 pb-1.5 text-sm">
            <p className="flex min-w-0 items-center gap-2 font-medium text-trust">
              <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
              <span className="line-clamp-2">נוסף לסל: {addedName}</span>
            </p>
            <a
              href="#items-title"
              className="flex min-h-11 shrink-0 items-center px-2 font-bold text-brand underline underline-offset-4"
            >
              לסל שלי
            </a>
          </div>
        )}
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

      {/* On a wide screen this is the order summary that stays beside the page. */}
      <div className="max-lg:hidden">
        <h2 className="text-xl font-medium">סיכום ההזמנה</h2>
        <dl className="mt-4 space-y-2 text-base">
          <Row label={units === 1 ? 'פריט אחד' : `${units} פריטים`}>
            {formatPrice(basket.totalPrice)}
          </Row>
          <Row label="משלוח" isGood={hasFreeShipping}>
            {hasFreeShipping ? 'חינם' : formatPrice(SHIPPING_PRICE)}
          </Row>
        </dl>
        {hasFreeShipping ? (
          <p className="mt-1 text-sm text-ink-muted">עד הבית, עד {DELIVERY_DAYS} ימי עסקים</p>
        ) : (
          <div className="mt-4">
            <ShippingProgress total={basket.totalPrice} />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 max-sm:flex-wrap sm:gap-3 lg:mt-5 lg:block lg:border-t lg:border-line lg:pt-4">
        <div className="shrink-0 ps-2 sm:ps-3 lg:ps-0">
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm text-ink-muted lg:justify-between lg:text-base">
            <span className="max-sm:sr-only">סה״כ</span>
            <span
              data-testid="total"
              className="ltr-nums font-display text-lg font-medium tabular-nums text-ink sm:text-xl lg:text-3xl"
            >
              <CountUp value={basket.totalPrice} />
            </span>
          </p>
          <p
            className={cn(
              'text-xs leading-tight lg:hidden',
              hasFreeShipping ? 'font-medium text-trust' : 'text-ink-muted',
            )}
          >
            {hasFreeShipping ? 'המשלוח חינם' : `ועוד ${formatPrice(SHIPPING_PRICE)} משלוח`}
          </p>
          {!hasFreeShipping && (
            <p className="text-sm text-ink-muted max-lg:hidden">לפני המשלוח</p>
          )}
          {hasPromotion && (
            <p className="mt-0.5 text-xs leading-tight text-ink-muted lg:text-sm">
              לפני הנחת מבצע
            </p>
          )}
        </div>
        <div className="flex gap-2 max-sm:ms-auto sm:shrink-0 lg:mt-5 lg:flex-col-reverse lg:gap-1">
          <button
            type="button"
            onClick={() => run('verify')}
            disabled={running !== null}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-tint px-4 text-sm font-semibold text-brand transition-colors hover:bg-brand-tint-hover disabled:opacity-70 max-sm:flex-col max-sm:gap-0 max-sm:px-2.5 max-sm:text-xs max-[374px]:px-1.5 lg:bg-transparent lg:hover:bg-brand-tint"
          >
            <RefreshCw
              className={cn('size-4 shrink-0', running === 'verify' && 'animate-spin')}
              aria-hidden
            />
            {running === 'verify' ? (
              'בודקים…'
            ) : (
              <span>
                <span className="max-sm:sr-only">בדיקת </span>מחיר ומלאי
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => run('checkout')}
            disabled={running !== null}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-3.5 text-sm font-semibold leading-tight text-white shadow-[0_10px_22px_-8px_rgba(143,21,54,0.6)] transition-[background-color,transform] hover:bg-brand-dark active:scale-[0.98] disabled:opacity-70 max-[374px]:max-w-20 max-[374px]:px-2.5 sm:px-6 sm:text-base lg:min-h-14 lg:text-lg"
          >
            {running === 'checkout' ? (
              'מכינים את הסל…'
            ) : (
              <span>
                <span className="max-sm:hidden">הכול לסל ו</span>לתשלום בשילב
              </span>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

function Row({
  label,
  isGood = false,
  children,
}: {
  label: string;
  isGood?: boolean;
  children: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className={cn('ltr-nums tabular-nums', isGood && 'font-semibold text-trust')}>
        {children}
      </dd>
    </div>
  );
}
