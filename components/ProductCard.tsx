import { BuyButton } from '@/components/BuyButton';
import { ProductImage } from '@/components/ProductImage';
import type { Product, ProductVariant } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  variant?: ProductVariant | null;
  /** Small label over the photo. */
  badge?: string;
  /** Why the engine picked it. */
  reason?: string;
  quantity?: number;
}

/** A live store product, laid out like the store's own grid card. */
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
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-white">
      <div className="relative">
        <ProductImage product={product} />
        {badge && (
          <span className="absolute start-0 top-2 bg-brand px-2 py-1 text-xs font-bold text-white">
            {badge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        {product.vendor && <p className="text-sm font-bold">{product.vendor}</p>}
        <h3 className="text-sm leading-snug">{product.name}</h3>

        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-base font-bold">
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
                      'ltr-nums border px-1.5 py-0.5 text-xs',
                      isChosen ? 'border-brand bg-brand font-bold text-white' : 'border-line',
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

        {reason && <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">{reason}</p>}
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
