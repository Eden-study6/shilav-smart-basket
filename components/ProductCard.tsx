import { Palette, Repeat2, Trash2 } from 'lucide-react';
import { BuyButton } from '@/components/BuyButton';
import { ProductImage } from '@/components/ProductImage';
import type { Product, ProductCategory, ProductVariant } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

/** Where a missing age is worth a warning; a towel or a wipe has none to state. */
const AGE_MATTERS: ReadonlySet<ProductCategory> = new Set<ProductCategory>([
  'toys_development',
  'feeding_set',
  'sleep_sack',
  'first_walk',
]);

interface ProductCardProps {
  product: Product;
  variant?: ProductVariant | null;
  /** Small label over the photo. */
  badge?: { label: string; className: string };
  /** Why the engine picked it. */
  reason?: string;
  quantity?: number;
  /** Makes the sizes selectable; omitted where there is no basket line to update. */
  onSelectVariant?: (variant: ProductVariant) => void;
  onRecolor?: () => void;
  onSwap?: () => void;
  onRemove?: () => void;
}

/** A live store product, with the engine's reason as a speech bubble. */
export function ProductCard({
  product,
  variant = null,
  badge,
  reason,
  quantity = 1,
  onSelectVariant,
  onRecolor,
  onSwap,
  onRemove,
}: ProductCardProps) {
  const price = variant?.price ?? product.price;
  const originalPrice = variant ? variant.originalPrice : product.originalPrice;
  const inStock = product.variants.filter((entry) => entry.available);
  const sized = inStock.filter((entry) => entry.size !== null);
  const needsChoice = Boolean(onSelectVariant) && !variant && sized.length > 0;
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

        {sized.length > 0 && (
          <div className="mt-2">
            <p
              className={cn('text-xs', needsChoice ? 'font-bold text-brand' : 'text-ink-muted')}
            >
              {needsChoice ? 'בחרו מידה:' : onSelectVariant ? 'המידה שלכם:' : 'מידות במלאי:'}
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {sized.map((entry) => {
                const isChosen = entry.id === variant?.id;
                const look = cn(
                  'ltr-nums rounded-full px-2.5 text-xs',
                  isChosen ? 'bg-brand font-bold text-white' : 'bg-sand',
                );
                return (
                  <li key={entry.id}>
                    {onSelectVariant ? (
                      <button
                        type="button"
                        aria-pressed={isChosen}
                        aria-label={`מידה ${entry.size}, ${product.name}`}
                        onClick={() => onSelectVariant(entry)}
                        className={cn(look, 'min-h-9 min-w-9', !isChosen && 'hover:bg-blush')}
                      >
                        {entry.size}
                      </button>
                    ) : (
                      <span className={cn(look, 'block py-1')}>
                        {entry.size}
                        {isChosen && <span className="sr-only"> (נבחרה)</span>}
                      </span>
                    )}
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
        {!product.ageRange && AGE_MATTERS.has(product.category) && (
          <p className="mt-2 text-xs text-ink-muted">
            שילב לא מציינת גיל מתאים בנתוני המוצר. כדאי לבדוק בעמוד המוצר.
          </p>
        )}

        <div className="mt-auto pt-3">
          {(onSwap || onRemove) && (
            <div className="mb-2 flex flex-wrap gap-2">
              {onRecolor && (
                <button
                  type="button"
                  onClick={onRecolor}
                  aria-label={`החלפת צבע: ${product.name}`}
                  className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-mint px-3 text-sm font-bold transition-colors hover:bg-blush"
                >
                  <Palette className="size-4" aria-hidden />
                  החלפת צבע
                </button>
              )}
              {onSwap && (
                <button
                  type="button"
                  onClick={onSwap}
                  aria-label={`החלפת ${product.name}`}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-sand px-3 text-sm font-bold transition-colors hover:bg-mint"
                >
                  <Repeat2 className="size-4" aria-hidden />
                  החלפה
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  onClick={onRemove}
                  aria-label={`הסרת ${product.name} מהסל`}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold text-brand ring-1 ring-inset ring-blush transition-colors hover:bg-blush"
                >
                  <Trash2 className="size-4" aria-hidden />
                  הסרה
                </button>
              )}
            </div>
          )}
          <BuyButton product={product} variant={variant} />
        </div>
      </div>
    </article>
  );
}
