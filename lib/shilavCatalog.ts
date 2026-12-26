/**
 * Shilav catalog mapping — pure functions, no I/O.
 *
 * Turns the storefront's public product JSON into our `Product`. Only facts the
 * source states are copied. Age, season, length and gender are inferred from the
 * size names, title and description, and stay `null` when nothing supports them.
 */
import type {
  AgeRange,
  Gender,
  Product,
  ProductCategory,
  ProductVariant,
  Season,
  SizeCode,
} from './types';
import { featuresIn, mainColor, withoutColor } from './hebrew';
import { PRETERM_SIZES, SIZE_BANDS } from './sizeBands';

export const SHILAV_ORIGIN = 'https://www.shilav.co.il';

/** Only images from Shilav's own folder on the Shopify CDN are ever rendered. */
const IMAGE_PREFIX = 'https://cdn.shopify.com/s/files/1/0666/5532/2281/';

interface CategorySource {
  /** Storefront collection handles, in priority order. */
  collections: string[];
  /** Title must match, for collections that mix product types. */
  include?: RegExp;
  exclude?: RegExp;
}

/** Order matters: a product in two categories belongs to the first one listed. */
export const CATEGORY_SOURCES: Record<ProductCategory, CategorySource> = {
  // Swim diapers share the collection but are not a daily basic.
  diapers: { collections: ['diapers'], exclude: /סווימ|בגד.?ים/ },
  wipes: { collections: ['wipes'], include: /מגבונ/ },
  first_walk: { collections: ['נעלי-צעד-ראשון'] },
  bodysuit: { collections: ['בגדי-גוף', 'newborn-bodysuits-sets'] },
  footie: { collections: ['אוברולים'] },
  crawling_pants: { collections: ['מכנסיים-ורגליות', 'newborn-pants'] },
  sleep_sack: { collections: ['sleepingbags'], include: /שקי? שינה/ },
  feeding_set: {
    collections: ['feeding-dishes', 'training-cups', 'bibs'],
    include: /סינר|כפית|כפיות|כף |צלח|קער|כוס|סט האכלה|סט כלי|סכו/,
    exclude: /תרמי|תרמוס|בקבוק|רזרב|חלופי|פיות|הנקה/,
  },
  outerwear: { collections: ['גקטים-ומעילים', 'coats'] },
  hat_accessories: { collections: ['hats_s26', 'accessories_'], include: /כובע/ },
  socks_shoes: { collections: ['גרביים', 'shoes'] },
  bath_care: { collections: ['baby-towels'] },
  bedding: { collections: ['tetra-nappies', 'swaddle-blankets'] },
  toys_development: { collections: ['baby_activity_toys'] },
};

export const CATEGORIES = Object.keys(CATEGORY_SOURCES) as ProductCategory[];

export const isCategory = (value: string): value is ProductCategory =>
  Object.prototype.hasOwnProperty.call(CATEGORY_SOURCES, value);

/** Categories sold by body size: never recommended without a matching size. */
export const SIZED_CATEGORIES: ReadonlySet<ProductCategory> = new Set<ProductCategory>([
  'bodysuit',
  'footie',
  'crawling_pants',
  'outerwear',
]);

/* ----------------------------- Source shapes ------------------------------ */

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The list endpoint sends shekels as a string ("54.90"); the single-product
 * endpoint sends agorot as a number (5490).
 */
export function parsePrice(value: unknown): number | null {
  const price =
    typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : typeof value === 'number'
        ? value / 100
        : NaN;
  return Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : null;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  lt: '<',
  gt: '>',
};

const plainText = (html: unknown): string =>
  typeof html === 'string'
    ? html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&#39;/g, "'")
        .replace(/&(\w+);/g, (match, name: string) => ENTITIES[name] ?? match)
        .replace(/\s+/g, ' ')
        .trim()
    : '';

/* ------------------------------- Inference -------------------------------- */

/**
 * Months covered by a Shilav size name. `null` for shoe sizes, one-size items
 * and preterm sizes, which must not be guessed from the baby's age.
 */
export function sizeToAgeRange(title: string): AgeRange | null {
  const size = title.trim().toLowerCase();
  if (size === 'nb') return { minMonths: 0, maxMonths: 1 };

  const months = size.match(/^(\d+)\s*-\s*(\d+)\s*m$/);
  if (months) return { minMonths: Number(months[1]), maxMonths: Number(months[2]) };

  // "2-3Y", and the store's mixed form "12-2y" (12 months to 2 years).
  const years = size.match(/^(\d+)\s*-\s*(\d+)\s*y/);
  if (years) {
    const from = Number(years[1]);
    const to = Number(years[2]);
    return from > to
      ? { minMonths: from, maxMonths: to * 12 }
      : { minMonths: from * 12, maxMonths: (to + 1) * 12 };
  }

  const year = size.match(/^(\d+)\s*y$/);
  if (year) return { minMonths: Number(year[1]) * 12, maxMonths: (Number(year[1]) + 1) * 12 };

  return null;
}

const overlap = (a: AgeRange, b: AgeRange): number =>
  Math.min(a.maxMonths, b.maxMonths) - Math.max(a.minMonths, b.minMonths);

/** In-stock variant that best covers a growth band, or `null` when none does. */
export function variantForSize(product: Product, code: SizeCode): ProductVariant | null {
  const band = SIZE_BANDS.find((entry) => entry.code === code);
  if (!band) return null;
  if (PRETERM_SIZES.has(code)) {
    return (
      product.variants.find(
        (variant) => variant.available && variant.size?.toUpperCase() === code,
      ) ?? null
    );
  }
  const needed = (band.ageRange.maxMonths - band.ageRange.minMonths) / 2;

  let best: ProductVariant | null = null;
  let bestOverlap = 0;
  for (const variant of product.variants) {
    if (!variant.available || !variant.ageRange) continue;
    const covered = overlap(variant.ageRange, band.ageRange);
    // `>=` lets the larger size win a tie: babies only grow.
    if (covered >= needed && covered >= bestOverlap) {
      best = variant;
      bestOverlap = covered;
    }
  }
  return best;
}

const NUMBER_WORDS: Record<string, number> = {
  שלושה: 3,
  ארבעה: 4,
  חמישה: 5,
  שישה: 6,
  תשעה: 9,
};

/** Age stated in the title or description, for items without age-based sizes. */
function ageFromText(title: string, text: string): AgeRange | null {
  const robe = /חלוק/.test(title) ? title.match(/(\d+)-(\d+)\s*$/) : null;
  if (robe) return { minMonths: Number(robe[1]) * 12, maxMonths: Number(robe[2]) * 12 };

  const range = text.match(/(\d+)\s*(?:-|עד)\s*(\d+)\s*חודשים/);
  if (range && Number(range[1]) < Number(range[2])) {
    return { minMonths: Number(range[1]), maxMonths: Number(range[2]) };
  }
  const months = text.match(/(?:מגיל|לגיל|גיל)\s*(\d+)\s*(?:\+\s*)?חודש/);
  if (months) return { minMonths: Number(months[1]), maxMonths: 999 };
  const word = text.match(/מגיל\s*(שלושה|ארבעה|חמישה|שישה|תשעה)\s*חודשים/);
  if (word) return { minMonths: NUMBER_WORDS[word[1]], maxMonths: 999 };
  const years = text.match(/(?:מגיל|לגילאי|גיל|גילאי)\s*(\d+)\s*(?:\+\s*)?(?:שנ|ומעלה)/);
  if (years) return { minMonths: Number(years[1]) * 12, maxMonths: 999 };
  if (/מגיל שנה/.test(text)) return { minMonths: 12, maxMonths: 999 };
  if (/מגיל שנתיים/.test(text)) return { minMonths: 24, maxMonths: 999 };
  if (/מגיל לידה|גיל לידה|מגיל 0(?!\d)|מהלידה/.test(text))
    return { minMonths: 0, maxMonths: 999 };
  return null;
}

const SUMMER =
  /קיץ|קיצי|שרוול(?:ים)? קצר|מכנסי?י?ם? (?:\S+ )?קצר|אוברול קצר|סנדל|רחב שוליים|כובע דלי/;
const WINTER =
  /חורף|חורפי|פוטר|פליז|מחמם|מחממת|פרוו|צמריר|חרמונית|כיסוי אוזניים|מעיל|סרוג|סריג סוודר|סוודר/;

function inferSeason(text: string, tags: string[]): Season | null {
  const summer = SUMMER.test(text) || tags.some((tag) => /^summer_?\d+/i.test(tag));
  const winter = WINTER.test(text) || tags.some((tag) => /^winter_\d{4}$/i.test(tag));
  if (summer === winter) return null; // no evidence, or contradicting evidence
  return summer ? 'summer' : 'winter';
}

function inferLength(text: string): 'short' | 'long' | undefined {
  const short = /קצר/.test(text);
  const long = /ארוכ|ארוך/.test(text);
  return short === long ? undefined : short ? 'short' : 'long';
}

/*
 * Who an item is clearly made for, by the store's own words: its colour, print and cut.
 * "לבנות"/"לבנים" also mean "white", so they never count. Neutral colours stay `null`.
 */
const GIRL_NAME =
  /וולן|וולנים|פפיונים|שמלה|שמלת|שמלות|טוניק|חצאית|טוטו|פרח|לבבות|נסיכ|פיות|חד[- ]?קרן|פרפר|בלרינ|מיני מאוס|קיטי|ורוד|ורדרד|פוקסיה|פודרה|סגול|לילך|מג'נטה/;
const GIRL_TEXT = /לילדות|לתינוקת|פרחוני|הדפסי? (?:של )?(?:פרח|לבבות)/;
const BOY_NAME =
  /דינוזאור|מכוני|משאי|טרקטור|כלי רכב|רכבי|כבאית|כדורגל|ספיידרמן|באטמן|כחול|נייבי|תכלת|תכול/;
const GIRL_COLORS: ReadonlySet<string> = new Set(['ורוד', 'סגול']);
const BOY_COLORS: ReadonlySet<string> = new Set(['כחול', 'תכלת']);

function inferGender(name: string, text: string, color: string | null): Gender | null {
  if (GIRL_NAME.test(name) || GIRL_TEXT.test(text) || GIRL_COLORS.has(color ?? '')) {
    return 'girl';
  }
  if (/יוניסקס/.test(text)) return 'unisex';
  return BOY_NAME.test(name) || BOY_COLORS.has(color ?? '') ? 'boy' : null;
}

/** Units in a multipack, so a five-pack is not suggested twice. */
function inferPackSize(title: string): number {
  const digits = title.match(/(?:מארז|סט)\s*(\d+)|(\d+)\s*יח/);
  const count = digits ? Number(digits[1] ?? digits[2]) : 0;
  if (count >= 2 && count <= 50) return count;
  if (/חמישיי?[תה]/.test(title)) return 5;
  if (/רביעיי?[תה]/.test(title)) return 4;
  if (/שלישיי?[תה]/.test(title)) return 3;
  if (/זוגות|^זוג|זוג |שני |שתי /.test(title)) return 2;
  return 1;
}

/** Diaper size from the name: "מידה 4+", "קסטרה קר 4+", "+4", "NB". */
function inferDiaperSize(name: string): string | null {
  const withoutCount = name.replace(/\d+\s*יח.*/, '');
  const match = withoutCount.match(/(?:^|\s)(\+?)([1-7])(\+?)(?=\s|$)/);
  if (match) return `${match[2]}${match[1] || match[3]}`;
  return /\bNB\b/.test(name) ? '1' : null;
}

/* ------------------------------- Normalizer ------------------------------- */

/**
 * Validate and convert one source product. Accepts both endpoint formats and
 * returns `null` for anything incomplete, so a partial record is never shown.
 */
export function normalizeProduct(raw: unknown, category: ProductCategory): Product | null {
  if (!isObject(raw)) return null;
  const { id, title, handle, vendor } = raw;
  if ((typeof id !== 'number' && typeof id !== 'string') || !id) return null;
  if (typeof title !== 'string' || !title.trim()) return null;
  if (typeof handle !== 'string' || !handle || !Array.isArray(raw.variants)) return null;

  const variants: ProductVariant[] = [];
  for (const entry of raw.variants) {
    if (!isObject(entry) || typeof entry.available !== 'boolean') continue;
    const price = parsePrice(entry.price);
    if (price === null || !entry.id) continue;
    const compareAt = parsePrice(entry.compare_at_price);
    const name = typeof entry.title === 'string' ? entry.title.trim() : '';
    variants.push({
      id: String(entry.id),
      sku: typeof entry.sku === 'string' ? entry.sku : '',
      size: name === '' || name === 'Default Title' ? null : name,
      price,
      ...(compareAt !== null && compareAt > price ? { originalPrice: compareAt } : {}),
      available: entry.available,
      ageRange: sizeToAgeRange(name),
    });
  }
  if (variants.length === 0) return null;

  const images = (Array.isArray(raw.images) ? raw.images : [])
    .map((image) => (isObject(image) ? image.src : image))
    .filter((src): src is string => typeof src === 'string')
    .map((src) => (src.startsWith('//') ? `https:${src}` : src))
    .filter((src) => src.startsWith(IMAGE_PREFIX))
    .slice(0, 3);

  const name = title.replace(/\s+/g, ' ').trim();
  const text = `${name} ${plainText(raw.body_html ?? raw.description)}`;
  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((tag): tag is string => typeof tag === 'string')
    : [];

  const sizedAges = variants.flatMap((variant) => (variant.ageRange ? [variant.ageRange] : []));
  const ageRange =
    sizedAges.length > 0
      ? {
          minMonths: Math.min(...sizedAges.map((age) => age.minMonths)),
          maxMonths: Math.max(...sizedAges.map((age) => age.maxMonths)),
        }
      : ageFromText(name, text);

  const color = mainColor(name) ?? mainColor(text);
  const inStock = variants.filter((variant) => variant.available);
  const cheapest = [...(inStock.length > 0 ? inStock : variants)].sort(
    (a, b) => a.price - b.price,
  )[0];

  return {
    id: String(id),
    handle,
    name,
    vendor: typeof vendor === 'string' ? vendor.trim() : '',
    category,
    url: `${SHILAV_ORIGIN}/products/${encodeURIComponent(handle)}`,
    images,
    price: cheapest.price,
    ...(cheapest.originalPrice ? { originalPrice: cheapest.originalPrice } : {}),
    available: inStock.length > 0,
    variants,
    ageRange,
    season: inferSeason(text, tags),
    gender: inferGender(name, text, color),
    garmentLength: SIZED_CATEGORIES.has(category) ? inferLength(text) : undefined,
    materials: [
      ...(/כותנה/.test(text) ? ['כותנה'] : []),
      ...(/אורגני/.test(text) ? ['אורגני'] : []),
    ],
    color,
    styleCode: tags.find((tag) => /^\d{7,8}$/.test(tag)) ?? null,
    modelName: withoutColor(name),
    diaperSize: category === 'diapers' ? inferDiaperSize(name) : null,
    features: featuresIn(text),
    packSize: inferPackSize(name),
  };
}

/** Categories followed up to size 6Y; the rest stop at age 3. */
const GROWS_WITH_CHILD: ReadonlySet<ProductCategory> = new Set<ProductCategory>([
  ...SIZED_CATEGORIES,
  'hat_accessories',
  'socks_shoes',
]);

/** Does this product belong in the category, for the sizes on our ladder? */
export function belongsToCategory(product: Product, category: ProductCategory): boolean {
  const { include, exclude } = CATEGORY_SOURCES[category];
  if (include && !include.test(product.name)) return false;
  if (exclude && exclude.test(product.name)) return false;
  const ageLimit = GROWS_WITH_CHILD.has(category) ? 84 : 36;
  if (product.ageRange && product.ageRange.minMonths >= ageLimit) return false;
  if (SIZED_CATEGORIES.has(category)) {
    return (
      product.ageRange !== null ||
      product.variants.some((variant) => PRETERM_SIZES.has(variant.size as SizeCode))
    );
  }
  return true;
}

/** Drop repeats, keeping the first category a product appeared under. */
export function dedupeProducts(products: Product[]): Product[] {
  const seen = new Set<string>();
  return products.filter((product) => {
    if (seen.has(product.id)) return false;
    seen.add(product.id);
    return true;
  });
}

/** Product page, opened on the exact size when one is chosen. */
export const productLink = (product: Product, variant?: ProductVariant | null): string =>
  variant ? `${product.url}?variant=${encodeURIComponent(variant.id)}` : product.url;

/**
 * Shopify cart link: opens Shilav's own cart, already filled. `storefront=true`
 * stops at the cart page, so the parent reviews the order before paying there.
 */
export const cartLink = (lines: Array<{ variantId: string; quantity: number }>): string =>
  `${SHILAV_ORIGIN}/cart/${lines
    .map((line) => `${encodeURIComponent(line.variantId)}:${line.quantity}`)
    .join(',')}?storefront=true`;
