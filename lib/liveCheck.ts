import type { Product, ProductVariant } from './types';
import { formatPrice } from './utils';

/** Nobody should wait longer than this in front of the checkout button. */
const CHECK_TIMEOUT_MS = 8_000;

export type LiveCheck =
  { status: 'ok' } | { status: 'changed' | 'sold_out' | 'failed'; message: string };

/** Compare what is on screen with a fresh read of the same product. */
export async function checkLive(
  product: Product,
  variant: ProductVariant | null,
): Promise<LiveCheck> {
  let fresh: Product;
  try {
    const response = await fetch(
      `/api/products/${encodeURIComponent(product.handle)}?category=${product.category}`,
      { signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) },
    );
    const body = (await response.json()) as { product?: Product; message?: string };
    if (!response.ok || !body.product) {
      return { status: 'failed', message: body.message ?? 'הבדיקה מול שילב נכשלה.' };
    }
    fresh = body.product;
  } catch {
    return { status: 'failed', message: 'הבדיקה מול שילב נכשלה.' };
  }

  const current = variant ? fresh.variants.find((entry) => entry.id === variant.id) : fresh;
  if (!current?.available) {
    return {
      status: 'sold_out',
      message: variant?.size ? `מידה ${variant.size} אזלה עכשיו.` : 'המוצר אזל עכשיו.',
    };
  }
  const shown = variant?.price ?? product.price;
  if (current.price !== shown) {
    return { status: 'changed', message: `המחיר התעדכן ל-${formatPrice(current.price)}.` };
  }
  return { status: 'ok' };
}
