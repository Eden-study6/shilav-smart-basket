'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ProductImage } from '@/components/ProductImage';
import { variantForSize } from '@/lib/shilavCatalog';
import type { BasketItem, Product, SizeCode } from '@/lib/types';
import { formatPrice } from '@/lib/utils';

/** Pick another live product of the same kind for one basket line. */
export function SwapDialog({
  item,
  alternatives,
  size,
  onPick,
  onClose,
}: {
  item: BasketItem;
  alternatives: Product[];
  size: SizeCode;
  onPick: (product: Product) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal(); // focus trap, Escape and focus return come with the element
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="swap-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-hidden rounded-panel bg-warm p-0 text-ink backdrop:bg-brand-dark/40"
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-start justify-between gap-4 p-5 pb-3 sm:p-7 sm:pb-4">
          <div>
            <h2 id="swap-title" className="text-xl font-bold">
              במה להחליף?
            </h2>
            <p className="mt-1 text-sm">במקום {item.product.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירה"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-white hover:bg-blush"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-6 sm:px-7">
          {alternatives.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {alternatives.map((product) => {
                const variant = variantForSize(product, size);
                return (
                  <li key={product.id}>
                    <button
                      type="button"
                      onClick={() => onPick(product)}
                      className="flex h-full w-full flex-col rounded-card bg-white p-2 text-start ring-1 ring-line transition-colors hover:ring-2 hover:ring-brand"
                    >
                      <span className="block w-full overflow-hidden rounded-2xl">
                        <ProductImage product={product} />
                      </span>
                      <span className="flex flex-1 flex-col p-2">
                        <span className="text-sm leading-snug">{product.name}</span>
                        <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 pt-2">
                          <span className="ltr-nums text-base font-bold">
                            {formatPrice(variant?.price ?? product.price)}
                          </span>
                          {variant?.size && (
                            <span className="ltr-nums text-sm">{variant.size}</span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-card bg-sand p-6 text-center">
              אין כרגע חלופה במלאי במידה הזאת. אפשר להסיר את הפריט או לבחור מידה אחרת.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
