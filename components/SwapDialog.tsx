'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ProductImage } from '@/components/ProductImage';
import type { ColorOptions } from '@/lib/engine';
import { swatchOf } from '@/lib/hebrew';
import type { BasketItem, Product, ProductVariant } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

/** Long lists are cut here; the colour filter narrows them first. */
const MAX_SIMILAR = 6;

/** Pick another live product for one basket line, by colour or freely. */
export function SwapDialog({
  item,
  options,
  mode,
  getVariant,
  getSizeName,
  onPick,
  onClose,
}: {
  item: BasketItem;
  options: ColorOptions;
  mode: 'any' | 'color';
  /** The size this line would get with the given product. */
  getVariant: (product: Product) => ProductVariant | null;
  getSizeName: (product: Product, variant: ProductVariant) => string;
  onPick: (product: Product) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [color, setColor] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal(); // focus trap, Escape and focus return come with the element
    return () => dialog?.close();
  }, []);

  const isColorMode = mode === 'color';
  const all = [...options.sameModel, ...options.similar];
  const colors = [...new Set(all.flatMap((product) => (product.color ? [product.color] : [])))];
  const inColor = (product: Product) => color === null || product.color === color;
  const sameModel = options.sameModel.filter(inColor);
  const similar = options.similar.filter(inColor).slice(0, MAX_SIMILAR);

  const grid = (products: Product[]) => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {products.map((product) => (
        <li key={product.id}>
          <Option
            product={product}
            variant={getVariant(product)}
            getSizeName={getSizeName}
            showColor={isColorMode}
            onPick={() => onPick(product)}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <dialog
      ref={ref}
      aria-labelledby="swap-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-hidden rounded-panel bg-white p-0 text-ink backdrop:bg-brand-dark/40"
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-start justify-between gap-4 p-5 pb-3 sm:p-7 sm:pb-4">
          <div>
            <h2 id="swap-title" className="text-xl font-bold">
              {isColorMode ? 'באיזה צבע?' : 'במה להחליף?'}
            </h2>
            <p className="mt-1 text-sm">במקום {item.product.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירה"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-white hover:bg-brand-tint"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {isColorMode && colors.length > 1 && (
          <div
            role="group"
            aria-label="סינון לפי צבע"
            className="flex shrink-0 gap-2 overflow-x-auto px-5 pb-4 pt-1 sm:px-7"
          >
            <ColorChip isActive={color === null} onClick={() => setColor(null)}>
              כל הצבעים
            </ColorChip>
            {colors.map((name) => (
              <ColorChip
                key={name}
                swatch={swatchOf(name)}
                isActive={color === name}
                onClick={() => setColor(name)}
              >
                {name}
              </ColorChip>
            ))}
          </div>
        )}

        <div className="space-y-6 overflow-y-auto px-5 pb-6 pt-1 sm:px-7">
          {sameModel.length > 0 && (
            <div>
              <h3 className="mb-3 text-base font-bold">אותו דגם</h3>
              {grid(sameModel)}
            </div>
          )}
          {similar.length > 0 && (
            <div>
              {isColorMode && (
                <h3 className="mb-3 text-base font-bold">
                  {options.sameModel.length > 0
                    ? 'פריטים דומים בצבעים אחרים'
                    : 'הדגם הזה קיים רק בצבע אחד. פריטים דומים בצבעים אחרים:'}
                </h3>
              )}
              {grid(similar)}
            </div>
          )}
          {sameModel.length + similar.length === 0 && (
            <p className="rounded-card bg-muted p-6 text-center">
              אין כרגע חלופה במלאי במידה הזאת. אפשר להסיר את הפריט או לבחור מידה אחרת.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}

function ColorChip({
  swatch,
  isActive,
  onClick,
  children,
}: {
  swatch?: string;
  isActive: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={cn(
        'flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm ring-1 transition-colors',
        isActive ? 'font-bold ring-2 ring-brand' : 'ring-line hover:ring-brand',
      )}
    >
      {swatch && (
        <span
          className="size-5 rounded-full ring-1 ring-field"
          style={{ backgroundColor: swatch }}
          aria-hidden
        />
      )}
      {children}
    </button>
  );
}

function Option({
  product,
  variant,
  getSizeName,
  showColor,
  onPick,
}: {
  product: Product;
  variant: ProductVariant | null;
  getSizeName: (product: Product, variant: ProductVariant) => string;
  showColor: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex h-full w-full flex-col rounded-card bg-white p-2 text-start ring-1 ring-line transition-colors hover:ring-2 hover:ring-brand"
    >
      <span className="block w-full overflow-hidden rounded-2xl">
        <ProductImage product={product} />
      </span>
      <span className="flex w-full flex-1 flex-col p-2">
        <span className="text-sm leading-snug">{product.name}</span>
        {showColor && product.color && (
          <span className="mt-1 flex items-center gap-1.5 text-sm">
            <span
              className="size-3.5 rounded-full ring-1 ring-field"
              style={{ backgroundColor: swatchOf(product.color) }}
              aria-hidden
            />
            {product.color}
          </span>
        )}
        <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 pt-2">
          <span className="ltr-nums text-base font-bold">
            {formatPrice(variant?.price ?? product.price)}
          </span>
          {variant?.size && (
            <span className="ltr-nums text-sm">{getSizeName(product, variant)}</span>
          )}
        </span>
      </span>
    </button>
  );
}
