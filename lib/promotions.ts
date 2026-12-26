/**
 * Shilav's own promotions. The store applies them outside the product prices, so
 * the title comes from its menu and the discount itself is never calculated here.
 */
import {
  chooseVariant,
  fitsAgeWindow,
  fitsGender,
  genderScore,
  getCurrentSeason,
} from './engine';
import type {
  CustomerProfile,
  GeneratedBasket,
  Product,
  ProductVariant,
  Season,
} from './types';

export interface Promotion {
  /** Exactly as written in the store's menu. */
  title: string;
  handle: string;
  url: string;
  /** Products taking part, by store id. */
  productIds: string[];
}

export interface Deal {
  product: Product;
  variant: ProductVariant;
}

const IS_PROMOTION = /\d\s*%|final sale|מבצע|שני ב|\d\s*\+\s*\d/i;
const MAX_PER_CATEGORY = 3;
const MAX_DEALS = 10;
const FEW_DEALS = 4;

/** Promotion links in the store menu, without duplicates. */
export function parsePromotions(html: string): Array<{ title: string; handle: string }> {
  const found = new Map<string, string>();
  for (const [, path, inner] of html.matchAll(
    /<a\b[^>]*href="[^"]*\/collections\/([^"/?#]+)"[^>]*>([\s\S]{0,300}?)<\/a>/g,
  )) {
    const title = inner
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
    if (!title || !IS_PROMOTION.test(title)) continue;
    let handle: string;
    try {
      handle = decodeURIComponent(path);
    } catch {
      continue;
    }
    if (!found.has(handle)) found.set(handle, title);
  }
  return [...found].map(([handle, title]) => ({ handle, title }));
}

/** A summer clearance has no place beside a winter basket, and the other way round. */
function isOffSeason(promotion: Promotion, season: Season): boolean {
  const text = `${promotion.title} ${promotion.handle}`;
  return (
    (season === 'winter' && /קיץ|summer/i.test(text)) ||
    (season === 'summer' && /חורף|winter/i.test(text))
  );
}

export const promotionsNow = (promotions: Promotion[], now: Date): Promotion[] =>
  promotions.filter((promotion) => !isOffSeason(promotion, getCurrentSeason(now)));

/** Items of one promotion in this child's size, leaving out what the basket holds. */
export function dealsFor(
  promotion: Promotion,
  customer: CustomerProfile,
  basket: GeneratedBasket,
  catalog: Product[],
): Deal[] {
  const included = new Set(promotion.productIds);
  const inBasket = new Set(basket.items.map((item) => item.product.id));
  const perCategory = new Map<string, number>();
  const suitable: Deal[] = [];
  for (const product of catalog) {
    if (!included.has(product.id) || inBasket.has(product.id) || !product.available) continue;
    if (basket.season === 'winter' && product.garmentLength === 'short') continue;
    if (!fitsGender(product, customer.babyGender)) continue;
    if (!fitsAgeWindow(product, customer.babyAgeMonths)) continue;
    const { variant } = chooseVariant(product, basket.targetSize);
    if (variant?.size) suitable.push({ product, variant });
  }

  // Colours that suit the child come first; the wrong ones only when little else is left.
  const score = ({ product }: Deal) => genderScore(product, customer.babyGender);
  const welcome = suitable.filter((deal) => score(deal) >= 0);
  const offered = welcome.length >= FEW_DEALS ? welcome : suitable;
  const deals: Deal[] = [];
  for (const deal of [...offered].sort((a, b) => score(b) - score(a))) {
    if (deals.length >= MAX_DEALS) break;
    const count = perCategory.get(deal.product.category) ?? 0;
    if (count >= MAX_PER_CATEGORY) continue;
    perCategory.set(deal.product.category, count + 1);
    deals.push(deal);
  }
  return deals;
}

export const promotedInBasket = (promotion: Promotion, basket: GeneratedBasket): number =>
  basket.items.filter((item) => promotion.productIds.includes(item.product.id)).length;
