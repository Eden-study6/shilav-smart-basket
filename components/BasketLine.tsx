'use client';

import { useId, useState } from 'react';
import { ChevronDown, Minus, Plus, type LucideIcon } from 'lucide-react';
import { Garment } from '@/components/Garment';
import { MAX_QUANTITY, sizeName } from '@/lib/engine';
import { productLink } from '@/lib/shilavCatalog';
import type { BasketItem, ProductCategory, ProductVariant, SizeCode } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

/** Where a missing age is worth a warning; a towel or a wipe has none to state. */
const AGE_MATTERS: ReadonlySet<ProductCategory> = new Set<ProductCategory>([
  'toys_development',
  'feeding_set',
  'sleep_sack',
  'first_walk',
]);

interface BasketLineProps {
  item: BasketItem;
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
export function BasketLine({
  item,
  targetSize,
  promotion,
  onChangeQuantity,
  onSelectVariant,
  onRecolor,
  onSwap,
  onRemove,
}: BasketLineProps) {
  const { product, selectedVariant: variant, quantity, reason } = item;
  const [isReasonOpen, setIsReasonOpen] = useState(false);
  const reasonId = useId();
  const price = variant?.price ?? product.price;
  const originalPrice = variant ? variant.originalPrice : product.originalPrice;
  const inStock = product.variants.filter((entry) => entry.available);
  const sized = inStock.filter((entry) => entry.size !== null);
  const hasPriceRange = !variant && inStock.some((entry) => entry.price !== product.price);

  return (
    <article className="grid grid-cols-[min(6.5rem,30vw)_minmax(0,1fr)] gap-x-4 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-7 sm:py-5">
      <Garment product={product} sizes="(min-width: 40rem) 160px, 104px" />

      <div className="min-w-0 self-center">
        <div className="flex items-start justify-between gap-x-4 max-[22rem]:flex-wrap">
          <div className="min-w-0">
            <h4 className="text-base font-semibold leading-snug sm:text-lg">
              <a
                href={productLink(product, variant)}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-4 hover:text-brand hover:underline"
              >
                {product.name}
              </a>
            </h4>
            {product.vendor && <p className="text-sm text-ink-muted">{product.vendor}</p>}
          </div>
          <p className="shrink-0 text-end">
            <span className="block font-display text-lg font-medium leading-snug">
              {hasPriceRange && <span className="font-sans text-sm">החל מ-</span>}
              <span className="ltr-nums">{formatPrice(price * quantity)}</span>
            </span>
            {quantity > 1 && (
              <span className="ltr-nums block text-xs text-ink-muted">
                {quantity} × {formatPrice(price)}
              </span>
            )}
            {originalPrice && (
              <s className="ltr-nums block text-xs text-ink-muted">
                <span className="sr-only">מחיר קודם </span>
                {formatPrice(originalPrice * quantity)}
              </s>
            )}
          </p>
        </div>
        {promotion && (
          <p className="mt-0.5 text-sm font-medium text-trust">במבצע: {promotion}</p>
        )}

        {!product.ageRange && AGE_MATTERS.has(product.category) && (
          <p className="mt-1 text-sm leading-snug text-ink-muted">
            {sized.length > 0
              ? 'שילב לא מציינת גיל מתאים בנתוני המוצר. כדאי לבדוק בעמוד המוצר.'
              : 'שילב לא מציינת גיל או מידה בנתוני המוצר. כדאי לבדוק בעמוד המוצר.'}
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:mt-3 sm:gap-2">
          {sized.length > 0 && (
            <div className="relative max-w-full">
              <select
                value={variant?.id ?? ''}
                onChange={(event) => {
                  const chosen = sized.find((entry) => entry.id === event.target.value);
                  if (chosen) onSelectVariant(chosen);
                }}
                aria-label={`מידה: ${product.name}`}
                className={cn(
                  'min-h-11 max-w-full appearance-none rounded-full bg-white pe-7 ps-3 text-sm font-semibold sm:pe-8 sm:ps-3.5 ring-1 ring-inset transition-shadow hover:ring-brand',
                  variant ? 'ring-control' : 'text-brand ring-brand',
                )}
              >
                {!variant && <option value="">בחרו מידה</option>}
                {sized.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    מידה {sizeName(product, entry, targetSize)}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute end-2.5 top-1/2 sm:end-3 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
            </div>
          )}
          <div
            role="group"
            aria-label={`כמות: ${product.name}`}
            className="flex items-center rounded-full bg-white ring-1 ring-inset ring-control"
          >
            <QuantityButton
              label="פחות אחד"
              icon={Minus}
              isDisabled={quantity <= 1}
              onClick={() => onChangeQuantity(quantity - 1)}
            />
            <span
              className="ltr-nums min-w-4 text-center text-sm font-semibold tabular-nums"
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

        <div className="-ms-1.5 mt-1 flex flex-wrap text-sm text-ink-muted">
          <LineAction
            onClick={() => setIsReasonOpen((isOpen) => !isOpen)}
            isExpanded={isReasonOpen}
            controls={reasonId}
          >
            למה זה בסל?
          </LineAction>
          <LineAction title={`החלפת ${product.name}`} onClick={onSwap}>
            החלפה
          </LineAction>
          {onRecolor && (
            <LineAction title={`החלפת צבע: ${product.name}`} onClick={onRecolor}>
              צבע
            </LineAction>
          )}
          <LineAction title={`הסרת ${product.name} מהסל`} onClick={onRemove}>
            הסרה
          </LineAction>
        </div>
        <div id={reasonId} hidden={!isReasonOpen} className="max-w-prose pb-1">
          <p className="text-base leading-relaxed">{reason}</p>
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
      className="grid h-11 w-9 place-items-center sm:w-10 rounded-full text-brand transition-colors hover:bg-brand-tint disabled:bg-transparent disabled:opacity-35"
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

function LineAction({
  title,
  isExpanded,
  controls,
  onClick,
  children,
}: {
  /** Full name for screen readers, when the short label needs the product. */
  title?: string;
  isExpanded?: boolean;
  controls?: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={title}
      aria-expanded={isExpanded}
      aria-controls={controls}
      onClick={onClick}
      className="min-h-11 px-1.5 underline-offset-4 transition-colors hover:text-brand hover:underline aria-expanded:text-brand sm:px-2"
    >
      {children}
    </button>
  );
}
