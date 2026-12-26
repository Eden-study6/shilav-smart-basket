import { Check } from 'lucide-react';
import { CheckoutButton } from '@/components/CheckoutButton';
import { CountUp } from '@/components/CountUp';
import { ShippingProgress } from '@/components/ShippingProgress';
import { DELIVERY_DAYS, FREE_SHIPPING_FROM, SHIPPING_PRICE } from '@/lib/shipping';
import type { GeneratedBasket } from '@/lib/types';
import type { Checkout } from '@/lib/useCheckout';
import { cn, formatPrice } from '@/lib/utils';

/**
 * The order summary: beside the page on wide screens, a bar at the bottom on small ones.
 * It also carries whatever the checkout has to say.
 */
export function BasketTotal({
  basket,
  checkout,
  addedName,
  hasPromotion,
}: {
  basket: GeneratedBasket;
  checkout: Checkout;
  /** Product that was just added from further down the page. */
  addedName: string | null;
  /** True when the store will take a promotion off some of these prices. */
  hasPromotion: boolean;
}) {
  const { outcome } = checkout;
  const units = basket.items.reduce((sum, item) => sum + item.quantity, 0);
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
            <ul className="text-brand">
              {outcome.problems.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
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

      <div className="flex items-center justify-between gap-2 sm:gap-3 lg:mt-5 lg:block lg:border-t lg:border-line lg:pt-4">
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
        <CheckoutButton
          checkout={checkout}
          className="lg:mt-5 lg:min-h-14 lg:w-full lg:text-lg"
        />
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
