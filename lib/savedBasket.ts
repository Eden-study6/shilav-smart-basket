/**
 * The parent's own changes to a basket, remembered in this browser only.
 *
 * Only ids, sizes and quantities are kept. Products and prices always come from the
 * live catalog, so a saved basket can never show an old price.
 */
import { lineId, withRecalculatedTotals } from './engine';
import type { BasketItem, GeneratedBasket, Product, SizeCode } from './types';

const KEY = 'basket-edits-v2';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

interface SavedLine {
  id: string;
  name: string;
  variantId: string | null;
  quantity: number;
  trigger: BasketItem['trigger'];
  reason: string;
}

interface SavedBasket {
  savedAt: number;
  /** The recommendation it was edited from; a new size or season makes it stale. */
  madeFor: string;
  targetSize: SizeCode;
  lines: SavedLine[];
}

type SavedBaskets = Record<string, SavedBasket | undefined>;

const madeFor = (basket: GeneratedBasket): string =>
  `${basket.growth.currentSize}:${basket.season}`;

function parse(raw: string | null): SavedBaskets {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === 'object' ? (value as SavedBaskets) : {};
  } catch {
    return {};
  }
}

let atLoad: SavedBaskets | null = null;
const NOTHING: SavedBaskets = {};

/** What was saved before this visit. Read once, so it stays stable while rendering. */
export function savedAtLoad(): SavedBaskets {
  if (!atLoad) {
    try {
      atLoad = parse(window.localStorage.getItem(KEY));
    } catch {
      atLoad = NOTHING; // storage can be blocked; the basket still works for this visit
    }
  }
  return atLoad;
}
export const nothingSaved = (): SavedBaskets => NOTHING;

/** Remember one child's basket, or forget it when it is back to the recommendation. */
export function saveBasket(customerId: string, basket: GeneratedBasket | null): void {
  try {
    const all = parse(window.localStorage.getItem(KEY));
    if (basket) {
      all[customerId] = {
        savedAt: Date.now(),
        madeFor: madeFor(basket),
        targetSize: basket.targetSize,
        lines: basket.items.map((item) => ({
          id: item.product.id,
          name: item.product.name,
          variantId: item.selectedVariant?.id ?? null,
          quantity: item.quantity,
          trigger: item.trigger,
          reason: item.reason,
        })),
      };
    } else {
      delete all[customerId];
    }
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Not remembered, but still applied for this visit.
  }
}

/** Rebuild a saved basket from live products; lines no longer in stock are named. */
export function restoreBasket(
  saved: SavedBasket | undefined,
  base: GeneratedBasket,
  catalog: Product[],
  now: Date,
): { basket: GeneratedBasket; gone: string[] } | null {
  if (!saved || !Array.isArray(saved.lines) || saved.madeFor !== madeFor(base)) return null;
  if (now.getTime() - saved.savedAt > MAX_AGE_MS) return null;

  const products = new Map(catalog.map((product) => [product.id, product]));
  for (const item of base.items) products.set(item.product.id, item.product);
  const gone: string[] = [];
  const items = saved.lines.flatMap((line): BasketItem[] => {
    const product = products.get(line.id);
    const variant = product?.variants.find(
      (entry) => entry.id === line.variantId && entry.available,
    );
    if (!product?.available || (line.variantId !== null && !variant)) {
      gone.push(line.name);
      return [];
    }
    const original = base.items.find((item) => item.product.id === line.id);
    return [
      {
        id: lineId(product, variant ?? null),
        product,
        quantity: line.quantity,
        score: original?.score ?? 0,
        reason: line.reason,
        closesGap: original?.closesGap ?? null,
        trigger: line.trigger,
        selectedVariant: variant ?? null,
        parentAdjusted: true,
      },
    ];
  });
  return {
    basket: withRecalculatedTotals({ ...base, items, targetSize: saved.targetSize }),
    gone,
  };
}
