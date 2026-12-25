import { BuyButton } from '@/components/BuyButton';
import { ProductImage } from '@/components/ProductImage';
import type { Product, ProductVariant } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  variant?: ProductVariant | null;
  /** Small label over the photo. */
  badge?: { label: string; className: string };
  /** Why the engine picked it. */
  reason?: string;
  quantity?: number;
}

/** A live store product, with the engine's reason as a speech bubble. */
export function ProductCard({
  product,
  variant = null,
  badge,
  reason,
  quantity = 1,
}: ProductCardProps) {
  const price = variant?.price ?? product.price;
  const originalPrice = variant ? variant.originalPrice : product.originalPrice;
  const inStock = product.variants.filter((entry) => entry.available);
  const sizes = inStock.flatMap((entry) => (entry.size ? [entry.size] : []));
  const hasPriceRange = !variant && inStock.some((entry) => entry.price !== product.price);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card bg-white ring-1 ring-line">
      <div className="relative m-2 overflow-hidden rounded-2xl sm:m-2.5">
        <ProductImage product={product} />
        {badge && (
          <span
            className={cn(
              'absolute start-2 top-2 rounded-full px-3 py-1 text-xs font-bold',
              badge.className,
            )}
          >
            {badge.label}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-1 sm:px-5 sm:pb-5">
        {product.vendor && <p className="text-sm font-bold">{product.vendor}</p>}
        <h3 className="text-sm leading-snug sm:text-base">{product.name}</h3>

        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-lg font-bold">
          <span>
            {hasPriceRange && <span className="text-sm font-normal">החל מ-</span>}
            <span className="ltr-nums">{formatPrice(price)}</span>
          </span>
          {originalPrice && (
            <s className="ltr-nums text-sm font-normal text-ink-muted">
              <span className="sr-only">מחיר קודם </span>
              {formatPrice(originalPrice)}
            </s>
          )}
          {quantity > 1 && (
            <span className="text-sm font-normal text-ink-muted">
              × <span className="ltr-nums">{quantity}</span>
            </span>
          )}
        </p>

        {sizes.length > 0 && (
          <div className="mt-2">
            <p className="text-xs text-ink-muted">
              {variant?.size ? 'המידה שנבחרה מתוך הזמינות:' : 'מידות זמינות:'}
            </p>
            <ul className="mt-1 flex flex-wrap gap-1" aria-label="מידות זמינות">
              {sizes.map((size) => {
                const isChosen = size === variant?.size;
                return (
                  <li
                    key={size}
                    className={cn(
                      'ltr-nums rounded-full px-2.5 py-1 text-xs',
                      isChosen ? 'bg-brand font-bold text-white' : 'bg-sand',
                    )}
                  >
                    {size}
                    {isChosen && <span className="sr-only"> (נבחרה)</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {reason && (
          <p className="mt-3 rounded-2xl rounded-ss-md bg-brand-tint px-3 py-2.5 text-sm leading-relaxed">
            {reason}
          </p>
        )}
        {!product.ageRange && (
          <p className="mt-2 text-xs text-ink-muted">
            שילב לא מציינת גיל מתאים בנתוני המוצר. כדאי לבדוק בעמוד המוצר.
          </p>
        )}

        <div className="mt-auto pt-3">
          <BuyButton product={product} variant={variant} />
        </div>
      </div>
    </article>
  );
}
