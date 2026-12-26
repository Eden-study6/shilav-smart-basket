import { Minus, Palette, Plus, Repeat2, Tag, Trash2, type LucideIcon } from 'lucide-react';
import { ProductImage } from '@/components/ProductImage';
import { MAX_QUANTITY, sizeName } from '@/lib/engine';
import { productLink } from '@/lib/shilavCatalog';
import type { Product, ProductCategory, ProductVariant, SizeCode } from '@/lib/types';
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
  variant: ProductVariant | null;
  /** Small label over the photo. */
  badge: { label: string; className: string };
  /** Why the engine picked it. */
  reason: string;
  quantity: number;
  /** Size the basket is built for, named beside the store's own size. */
  targetSize: SizeCode;
  /** Title of the store promotion this product takes part in. */
  promotion?: string;
  onChangeQuantity: (quantity: number) => void;
  onSelectVariant: (variant: ProductVariant) => void;
  /** Omitted when no other colour is in stock. */
  onRecolor?: () => void;
  onSwap: () => void;
  onRemove: () => void;
}

/**
 * One line of the basket. It has no buy button on purpose: the page has a single
 * purchase action, and the name leads to the product on Shilav's site.
 */
export function ProductCard({
  product,
  variant,
  badge,
  reason,
  quantity,
  targetSize,
  promotion,
  onChangeQuantity,
  onSelectVariant,
  onRecolor,
  onSwap,
  onRemove,
}: ProductCardProps) {
  const price = variant?.price ?? product.price;
  const originalPrice = variant ? variant.originalPrice : product.originalPrice;
  const inStock = product.variants.filter((entry) => entry.available);
  const sized = inStock.filter((entry) => entry.size !== null);
  const hasPriceRange = !variant && inStock.some((entry) => entry.price !== product.price);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card bg-white shadow-[0_6px_16px_-10px_rgba(31,27,28,0.25)] ring-1 ring-line">
      <div className="relative m-2 overflow-hidden rounded-2xl sm:m-2.5">
        <ProductImage product={product} />
        <span
          className={cn(
            'absolute start-2 top-2 rounded-full px-3 py-1 text-xs font-bold',
            badge.className,
          )}
        >
          {badge.label}
        </span>
      </div>

      <div className="flex flex-1 flex-col px-3 pb-2 pt-1 sm:px-4">
        {product.vendor && <p className="text-sm font-bold">{product.vendor}</p>}
        <h3 className="text-sm leading-snug">
          <a
            href={productLink(product, variant)}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 hover:text-brand hover:underline"
          >
            {product.name}
          </a>
        </h3>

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
        </p>
        {promotion && (
          <p className="mt-1 flex items-start gap-1.5 text-xs font-medium leading-snug text-trust">
            <Tag className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>במבצע: {promotion}</span>
          </p>
        )}

        {sized.length > 0 && (
          <select
            value={variant?.id ?? ''}
            onChange={(event) => {
              const chosen = sized.find((entry) => entry.id === event.target.value);
              if (chosen) onSelectVariant(chosen);
            }}
            aria-label={`מידה: ${product.name}`}
            className={cn(
              'mt-2 min-h-11 w-full rounded-full border px-3 text-sm font-bold',
              variant ? 'border-line bg-muted' : 'border-brand bg-deals text-brand',
            )}
          >
            {!variant && <option value="">בחרו מידה</option>}
            {sized.map((entry) => (
              <option key={entry.id} value={entry.id}>
                מידה {sizeName(product, entry, targetSize)}
              </option>
            ))}
          </select>
        )}

        <div className="mt-2 flex items-center justify-between text-sm">
          <span aria-hidden>כמות</span>
          <div role="group" aria-label={`כמות: ${product.name}`} className="flex items-center">
            <QuantityButton
              label="פחות אחד"
              icon={Minus}
              isDisabled={quantity <= 1}
              onClick={() => onChangeQuantity(quantity - 1)}
            />
            <span
              className="ltr-nums min-w-6 text-center text-base font-bold"
              aria-live="polite"
            >
              {quantity}
            </span>
            <QuantityButton
              label="עוד אחד"
              icon={Plus}
              isDisabled={quantity >= MAX_QUANTITY}
              onClick={() => onChangeQuantity(quantity + 1)}
            />
          </div>
        </div>

        <details className="text-sm">
          <summary className="flex min-h-11 items-center font-bold text-brand">
            למה זה בסל?
          </summary>
          <p className="rounded-2xl bg-deals px-3 py-2.5 leading-relaxed">{reason}</p>
        </details>
        {!product.ageRange && AGE_MATTERS.has(product.category) && (
          <p className="mt-2 text-xs text-ink-muted">
            {sized.length > 0
              ? 'שילב לא מציינת גיל מתאים בנתוני המוצר. כדאי לבדוק בעמוד המוצר.'
              : 'שילב לא מציינת גיל או מידה בנתוני המוצר. כדאי לבדוק בעמוד המוצר.'}
          </p>
        )}

        <div className="mt-auto flex justify-between gap-1 pt-3">
          {onRecolor && (
            <CardAction
              label="צבע"
              title={`החלפת צבע: ${product.name}`}
              icon={Palette}
              onClick={onRecolor}
            />
          )}
          <CardAction
            label="החלפה"
            title={`החלפת ${product.name}`}
            icon={Repeat2}
            onClick={onSwap}
          />
          <CardAction
            label="הסרה"
            title={`הסרת ${product.name} מהסל`}
            icon={Trash2}
            onClick={onRemove}
          />
        </div>
      </div>
    </article>
  );
}

function QuantityButton({
  label,
  icon: Icon,
  isDisabled,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  isDisabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={isDisabled}
      onClick={onClick}
      className="group grid size-11 place-items-center disabled:opacity-40"
    >
      <span className="grid size-8 place-items-center rounded-full ring-1 ring-inset ring-control transition-colors group-enabled:group-hover:bg-brand-tint">
        <Icon className="size-4 text-brand" aria-hidden />
      </span>
    </button>
  );
}

function CardAction({
  label,
  title,
  icon: Icon,
  onClick,
}: {
  label: string;
  title: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={title}
      className="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs transition-colors hover:bg-brand-tint"
    >
      <Icon className="size-5 text-brand" aria-hidden />
      {label}
    </button>
  );
}
