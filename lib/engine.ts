/**
 * Core recommendation engine for the Personalized Milestone Basket.
 *
 * Priority order, by design:
 *   1. Developmental milestones (what the baby needs at this stage)
 *   2. Generic seasonality (what the calendar says, not today's forecast)
 *   3. Everything else — weather anomalies are demoted to `secondarySuggestions`
 *      and never compete with a milestone gap for a slot in the main basket.
 *
 * Every function here is pure and deterministic. The live catalog is passed in by
 * the caller; nothing in this file reads products on its own.
 */

import { monthsText } from './season';
import {
  CATEGORY_LABELS,
  SEASON_LABELS,
  SIZE_ORDER,
  STAGE_LABELS,
  type BasketItem,
  type CustomerProfile,
  type Gender,
  type GeneratedBasket,
  type GrowthProjection,
  type MilestoneRule,
  type Product,
  type ProductVariant,
  type ProductCategory,
  type PurchaseHistory,
  type Season,
  type SizeBand,
  type SizeCode,
  type MilestoneStage,
} from './types';
import {
  MILESTONE_RULES,
  PURCHASE_HISTORY,
  getPurchaseHistoryForCustomer,
} from './demoProfiles';
import { SIZE_BANDS } from './sizeBands';
import { SIZED_CATEGORIES, variantForSize } from './shilavCatalog';

/* -------------------------------------------------------------------------- */
/*                             Baby Growth Index                               */
/* -------------------------------------------------------------------------- */

const clampMonths = (months: number): number => Math.min(Math.max(months, 0), 35);

/** The size band that fits a baby of `ageMonths`. Ages past 36m clamp to the top band. */
export function getSizeBandForAge(ageMonths: number): SizeBand {
  const age = clampMonths(ageMonths);
  return (
    SIZE_BANDS.find(
      (band) => age >= band.ageRange.minMonths && age < band.ageRange.maxMonths,
    ) ?? SIZE_BANDS[SIZE_BANDS.length - 1]
  );
}

export const getSizeBand = (code: SizeCode): SizeBand =>
  SIZE_BANDS.find((band) => band.code === code) ?? SIZE_BANDS[0];

/** Position on the size ladder; -1 when the code is unknown. */
const sizeIndex = (code: SizeCode): number => SIZE_ORDER.indexOf(code);

/** The next size up, or `null` at the top of the ladder. */
export function getNextSize(code: SizeCode): SizeCode | null {
  const index = sizeIndex(code);
  return index >= 0 && index < SIZE_ORDER.length - 1 ? SIZE_ORDER[index + 1] : null;
}

/**
 * Baby Growth Index — where this baby sits on the sizing ladder and what to buy next.
 *
 * A size counts as "owned" when a past apparel purchase was in that size. When the
 * size that fits today is already covered, the recommendation moves a rung up:
 * there is no point selling a parent the size their drawer is already full of.
 */
export function getGrowthProjection(
  profile: CustomerProfile,
  history: PurchaseHistory[] = getPurchaseHistoryForCustomer(profile.id),
): GrowthProjection {
  const currentBand = getSizeBandForAge(profile.babyAgeMonths);
  const currentSize = currentBand.code;
  const nextSize = getNextSize(currentSize);

  const ownedSizes: SizeCode[] = [];
  for (const purchase of history) {
    if (purchase.size && !ownedSizes.includes(purchase.size)) ownedSizes.push(purchase.size);
  }
  ownedSizes.sort((a, b) => sizeIndex(a) - sizeIndex(b));

  const currentSizeCovered = ownedSizes.includes(currentSize);
  const upgradedFromOwnedSize = currentSizeCovered && nextSize !== null;
  const recommendedSize = upgradedFromOwnedSize && nextSize ? nextSize : currentSize;

  const monthsToNextSize = nextSize
    ? Math.max(0, currentBand.ageRange.maxMonths - clampMonths(profile.babyAgeMonths))
    : null;

  const soon =
    !upgradedFromOwnedSize && nextSize && monthsToNextSize !== null && monthsToNextSize <= 2
      ? `, ו${monthsToNextSize === 0 ? 'ממש בקרוב' : `בעוד כ${monthsText(monthsToNextSize)}`} יגיע תורה של ${nextSize}`
      : '';
  const owned = upgradedFromOwnedSize
    ? ` במידה הזאת כבר הצטיידתם, אז הסל כבר ב${getSizeBand(recommendedSize).label}.`
    : '';
  const explanation = `בגיל של ${profile.babyName} המידה היא בדרך כלל ${currentSize}${soon}.${owned} כל ילד גדל בקצב שלו, אז אפשר לבחור מידה אחרת והסל יתעדכן.`;

  return {
    babyAgeMonths: profile.babyAgeMonths,
    currentSize,
    nextSize,
    monthsToNextSize,
    ownedSizes,
    recommendedSize,
    upgradedFromOwnedSize,
    explanation,
  };
}

/* -------------------------------------------------------------------------- */
/*                          Stage & season resolution                          */
/* -------------------------------------------------------------------------- */

export function getMilestoneRuleForAge(ageMonths: number): MilestoneRule {
  const age = clampMonths(ageMonths);
  return (
    MILESTONE_RULES.find(
      (rule) => age >= rule.ageRange.minMonths && age < rule.ageRange.maxMonths,
    ) ?? MILESTONE_RULES[MILESTONE_RULES.length - 1]
  );
}

/** The stage after `stage`, or `null` at the end of the 0–36m ladder. */
export function getUpcomingStage(ageMonths: number): MilestoneStage | null {
  const current = getMilestoneRuleForAge(ageMonths);
  const index = MILESTONE_RULES.findIndex((rule) => rule.id === current.id);
  return index >= 0 && index < MILESTONE_RULES.length - 1
    ? MILESTONE_RULES[index + 1].stage
    : null;
}

/**
 * Generic seasonality — the calendar season in Israel, not today's forecast.
 * This is a primary driver of the basket; live weather only ever adds secondary
 * suggestions on top.
 */
export function getCurrentSeason(date: Date = new Date()): Season {
  const month = date.getMonth() + 1; // 1–12
  if (month === 12 || month <= 3) return 'winter';
  if (month >= 6 && month <= 9) return 'summer';
  return 'transitional'; // אפריל–מאי, אוקטובר–נובמבר
}

/** How well a product's season fits the season we are buying for. */
export function seasonFit(
  productSeason: Season | null,
  target: Season,
): 'match' | 'neutral' | 'clash' {
  if (productSeason === null) return 'neutral'; // the store does not say
  if (productSeason === 'all_season' || target === 'all_season') return 'neutral';
  if (productSeason === target) return 'match';
  const opposites: Record<string, Season> = { winter: 'summer', summer: 'winter' };
  if (opposites[productSeason] === target) return 'clash';
  return 'neutral'; // transitional against winter/summer
}

/* -------------------------------------------------------------------------- */
/*                               Gap analysis                                  */
/* -------------------------------------------------------------------------- */

export interface CategoryGap {
  category: ProductCategory;
  /** Units the parent already owns in this category. */
  owned: number;
  /** Units the milestone rule expects. */
  required: number;
  /** Shortfall, always >= 1 for a real gap. */
  missing: number;
  /** True for `requiredCategories`, false for `optionalCategories`. */
  isRequired: boolean;
}

/** Units owned per category. Clothes the baby has outgrown no longer count. */
export function getOwnedQuantitiesByCategory(
  history: PurchaseHistory[],
  currentSize: SizeCode,
): Partial<Record<ProductCategory, number>> {
  const owned: Partial<Record<ProductCategory, number>> = {};
  for (const purchase of history) {
    if (purchase.size && sizeIndex(purchase.size) < sizeIndex(currentSize)) continue;
    owned[purchase.category] = (owned[purchase.category] ?? 0) + purchase.quantity;
  }
  return owned;
}

/**
 * Subtract what the parent owns from the milestone checklist.
 * Required categories come first, then optional ones — the caller can slice.
 */
export function analyzeGaps(
  profile: CustomerProfile,
  history: PurchaseHistory[] = getPurchaseHistoryForCustomer(profile.id),
): CategoryGap[] {
  const rule = getMilestoneRuleForAge(profile.babyAgeMonths);
  const owned = getOwnedQuantitiesByCategory(
    history,
    getSizeBandForAge(profile.babyAgeMonths).code,
  );

  const toGap = (category: ProductCategory, isRequired: boolean): CategoryGap => {
    const required = isRequired ? rule.minimumQuantityPerCategory : 1;
    const ownedCount = owned[category] ?? 0;
    return {
      category,
      owned: ownedCount,
      required,
      missing: Math.max(0, required - ownedCount),
      isRequired,
    };
  };

  return [
    ...rule.requiredCategories.map((category) => toGap(category, true)),
    ...rule.optionalCategories.map((category) => toGap(category, false)),
  ].filter((gap) => gap.missing > 0);
}

/* -------------------------------------------------------------------------- */
/*                             Adaptive tone layer                             */
/* -------------------------------------------------------------------------- */

/**
 * Reason copy speaks to the parent's day, with a slightly different scene by age:
 * `gentle` for the first six months, `warm` after. Both are encouraging, never a warning.
 */
export type ReasonTone = 'gentle' | 'warm';

/** Age in months at which the copy switches register. */
export const TONE_SWITCH_MONTHS = 6;

export const getToneForAge = (ageMonths: number): ReasonTone =>
  ageMonths < TONE_SWITCH_MONTHS ? 'gentle' : 'warm';

/*
 * These lines sit next to real products, so they speak about the need and never
 * about features of the item, which only the store's own page can state.
 */
const REASON_TEMPLATES: Record<ProductCategory, Record<ReasonTone, string>> = {
  bodysuit: {
    gentle: 'השכבה הראשונה, הכי קרובה לגוף. בגיל הזה טוב שתמיד יש עוד אחד נקי במגירה.',
    warm: 'נכנסים לכביסה כמעט כל יום. טוב שתמיד יש עוד אחד נקי במגירה.',
  },
  footie: {
    gentle: 'פריט אחד, כמה לחיצות, וחוזרים להתכרבל.',
    warm: 'פריט אחד שפותר את הבוקר: לובשים, סוגרים ויוצאים מהבית.',
  },
  crawling_pants: {
    gentle: 'רגליים קטנות שלא נחות לרגע צריכות מכנסיים שנוח לזוז בהם.',
    warm: 'מכנסיים שנוח לזוז בהם, לכל ההרפתקאות של היום.',
  },
  sleep_sack: {
    gentle: 'במקום שמיכה רופפת במיטה, וכולם ישנים רגועים יותר. חשוב לבחור מידה שמתאימה.',
    warm: 'נשאר במקום גם אחרי חמש התהפכויות. חשוב לבחור מידה שמתאימה.',
  },
  feeding_set: {
    gentle: 'לקראת הטעימות הראשונות, עם כל הפרצופים המצחיקים שיגיעו איתן.',
    warm: 'לארוחות שמתחילות בצלחת ונגמרות בשיער.',
  },
  outerwear: {
    gentle: 'שכבה לטיול בעגלה, שקל להוסיף וקל להוריד.',
    warm: 'יוצאים לגן השעשועים? השכבה שתמיד טוב שיש ליד הדלת.',
  },
  hat_accessories: {
    gentle: 'לטיולים בחוץ. בבית ובשינה מורידים, ומרוויחים עוד נשיקה בראש.',
    warm: 'ליד הדלת, מוכן לכל יציאה מהבית.',
  },
  socks_shoes: {
    gentle: 'כפות רגליים קטנות, וגרביים שנעלמים בכביסה. טוב שיש עוד זוג.',
    warm: 'רגליים שלא נחות לרגע, וגרביים שנעלמים בכביסה. טוב שיש עוד זוג.',
  },
  bath_care: {
    gentle: 'לרגע הכי מתוק ביום: יוצאים מהאמבט ישר לחיבוק במגבת.',
    warm: 'לרגע הכי מתוק ביום: יוצאים מהאמבט ישר לחיבוק במגבת.',
  },
  bedding: {
    gentle: 'על הכתף, בתיק ובעגלה. הבד הקטן שתמיד מחפשים.',
    warm: 'על הכתף, בתיק ובעגלה. הבד הקטן שתמיד מחפשים.',
  },
  toys_development: {
    gentle: 'לרגעי המשחק הקטנים שלכם ביחד, מותאם לגיל.',
    warm: 'לרגעי המשחק שלכם ביחד, מותאם לגיל.',
  },
  diapers: {
    gentle: 'שלא תיתקעו בלי. חבילה מוכנה, ודבר אחד פחות לזכור.',
    warm: 'שלא תיתקעו בלי. חבילה מוכנה, ודבר אחד פחות לזכור.',
  },
  wipes: {
    gentle: 'לבית, לתיק ולאוטו. דבר אחד פחות לזכור.',
    warm: 'לבית, לתיק ולאוטו. דבר אחד פחות לזכור.',
  },
  first_walk: {
    gentle: 'לצעדים שעוד יגיעו, כל אחד בקצב שלו. כדאי למדוד את כף הרגל לפני שבוחרים.',
    warm: 'לכל המקומות שעוד תגיעו אליהם ביחד. כדאי למדוד את כף הרגל לפני שבוחרים.',
  },
};

/**
 * Warm copy that would misfire on an older toddler. Applied from 18 months, where
 * "the first taste of sweet potato" is a year out of date.
 */
const LATE_TODDLER_OVERRIDES: Partial<Record<ProductCategory, string>> = {
  feeding_set: '״אני לבד!״ גם בארוחה? הנה כלים בגודל הנכון לידיים קטנות.',
};

/** Age from which `LATE_TODDLER_OVERRIDES` replaces the standard warm copy. */
const LATE_TODDLER_MONTHS = 18;

interface ReasonContext {
  product: Product;
  tone: ReasonTone;
  trigger: BasketItem['trigger'];
  gap?: CategoryGap;
  growth: GrowthProjection;
  season: Season;
  /** Last size bought in this category, when the baby has since outgrown it. */
  outgrownSize?: SizeCode;
  /** Degrees below the 7-day average, for weather-driven suggestions. */
  temperatureDropC?: number;
  city?: string;
}

/** Build the Hebrew, customer-facing reason for one basket line. */
export function buildReason(context: ReasonContext): string {
  const { product, tone, trigger, gap, growth, season, outgrownSize, temperatureDropC, city } =
    context;
  const override =
    tone === 'warm' && growth.babyAgeMonths >= LATE_TODDLER_MONTHS
      ? LATE_TODDLER_OVERRIDES[product.category]
      : undefined;
  const base = override ?? REASON_TEMPLATES[product.category][tone];
  const sizeLabel = getSizeBand(growth.recommendedSize).label;
  const supportsSize =
    SIZED_CATEGORIES.has(product.category) &&
    variantForSize(product, growth.recommendedSize) !== null;

  // What changed for this child comes first; the general need follows.
  const clauses: string[] = [];
  if (outgrownSize) {
    clauses.push(
      `בפעם הקודמת קניתם במידה ${outgrownSize}, ועכשיו הגיע תורה של ${growth.recommendedSize}.`,
    );
  } else if (trigger === 'milestone_gap' && gap) {
    clauses.push('טוב שיהיה בגיל הזה, ועוד לא ראינו בקניות שלכם.');
  }
  if (product.season === season) clauses.push(`מתאים ל${SEASON_LABELS[season]}.`);
  clauses.push(base);

  if (trigger === 'size_upgrade' || (supportsSize && growth.upgradedFromOwnedSize)) {
    clauses.push(`במידה הקודמת כבר הצטיידתם, אז הפעם בחרנו ${sizeLabel}.`);
  }

  if (trigger === 'weather' && temperatureDropC !== undefined) {
    const drop = Math.round(temperatureDropC);
    clauses.push(
      tone === 'gentle'
        ? `נרשמה ירידה של כ-${drop} מעלות מהממוצע ב${city ?? 'אזור מגוריכם'}; שכבה נוספת מומלצת עד להתייצבות מזג האוויר.`
        : `צנח פתאום ב-${drop} מעלות ב${city ?? 'אזור שלכם'} – שווה שכבה נוספת בהישג יד.`,
    );
  }

  if (product.diaperSize) {
    clauses.push(
      `בחרנו מידה ${product.diaperSize} לפי הגיל. היא נקבעת לפי משקל, אז כדאי לוודא שהיא מתאימה.`,
    );
  }

  return clauses.join(' ');
}

/* -------------------------------------------------------------------------- */
/*                                  Scoring                                    */
/* -------------------------------------------------------------------------- */

/** How far ahead of the baby's current age the engine is willing to buy. */
const LOOKAHEAD_MONTHS = 3;

/** Weights are relative; milestone gaps must always outrank everything else. */
const WEIGHTS = {
  requiredGap: 60,
  optionalGap: 25,
  seasonMatch: 18,
  seasonNeutral: 6,
  sizeFit: 14,
  buysAhead: 8,
  preferredCategory: 10,
  discount: 4,
  genderMatch: 10,
  /** Outweighs season and size together, so any alternative wins. */
  genderClash: -45,
} as const;

/** Used up daily, so every basket carries one of each. */
export const ESSENTIALS: ProductCategory[] = ['diapers', 'wipes'];

/**
 * Usual diaper size for an average child of this age. Diapers go by weight, so
 * wherever this is used the parent is told to check it.
 */
export function getDiaperSize(ageMonths: number): string {
  const steps: Array<[number, string]> = [
    [1, '1'],
    [3, '2'],
    [8, '3'],
    [16, '4'],
    [24, '4+'],
  ];
  return steps.find(([until]) => ageMonths < until)?.[1] ?? '5';
}

/**
 * Age check. Sized clothing is decided by its size instead. An unstated age is
 * allowed and labelled in the UI, except for toys: small parts make "unknown"
 * unsafe, and buying ahead of the stated age is not offered either.
 */
export function fitsAgeWindow(product: Product, ageMonths: number): boolean {
  if (product.category === 'diapers') return product.diaperSize === getDiaperSize(ageMonths);
  if (SIZED_CATEGORIES.has(product.category)) return true;
  const isToy = product.category === 'toys_development';
  if (!product.ageRange) return !isToy;
  const lookahead = isToy ? 0 : LOOKAHEAD_MONTHS;
  return (
    product.ageRange.minMonths <= ageMonths + lookahead &&
    product.ageRange.maxMonths > ageMonths
  );
}

/** Not clothes: colour says nothing about who they suit, so nothing is filtered out. */
const FOR_EVERY_CHILD: ReadonlySet<ProductCategory> = new Set<ProductCategory>([
  'diapers',
  'wipes',
  'toys_development',
  'feeding_set',
  'bedding',
  'bath_care',
]);

/**
 * A boy is never offered clothes that are clearly a girl's. The other way round is a
 * preference (`genderScore`): a girl gets blue only when nothing else fits.
 */
export const fitsGender = (product: Product, babyGender: Gender): boolean =>
  babyGender !== 'boy' || product.gender !== 'girl' || FOR_EVERY_CHILD.has(product.category);

/** How well the colour and print suit this child. Neutral items score zero. */
export function genderScore(product: Product, babyGender: Gender): number {
  if (babyGender === 'unisex' || !product.gender || product.gender === 'unisex') return 0;
  if (product.gender === babyGender) return WEIGHTS.genderMatch;
  return babyGender === 'girl' && !FOR_EVERY_CHILD.has(product.category)
    ? WEIGHTS.genderClash
    : -WEIGHTS.genderMatch;
}

/** Identity of a basket line. In this store a colour is a product and a size a variant. */
export const lineId = (product: Product, variant: ProductVariant | null): string =>
  `${product.id}:${variant?.id ?? 'no-size'}`;

/**
 * The size to put in the basket. `null` with `orderable: true` means the parent
 * has to choose (shoe sizes); `orderable: false` means nothing in stock fits.
 */
export function chooseVariant(
  product: Product,
  size: SizeCode,
): { orderable: boolean; variant: ProductVariant | null } {
  const matched = variantForSize(product, size);
  if (matched) return { orderable: true, variant: matched };
  const inStock = product.variants.filter((variant) => variant.available);
  // Every age-named size was a miss, so the item does not fit this baby.
  if (inStock.length === 0 || inStock.every((variant) => variant.ageRange !== null)) {
    return { orderable: false, variant: null };
  }
  if (SIZED_CATEGORIES.has(product.category)) return { orderable: false, variant: null };
  const only = product.variants.length === 1 ? inStock[0] : null;
  return { orderable: true, variant: only };
}

/** Items worth having in duplicate; two coats or two dish sets are not. */
const REPEATABLE: ReadonlySet<ProductCategory> = new Set<ProductCategory>([
  'bodysuit',
  'footie',
  'crawling_pants',
  'socks_shoes',
  'bedding',
]);

/** Multipacks count as several units, so a five-pack is never suggested twice. */
const needsAnother = ({ product, gap }: ScoredCandidate): boolean =>
  REPEATABLE.has(product.category) &&
  !/נעל|מגפ|סנדל/.test(product.name) && // socks run out, one pair of shoes is enough
  gap !== undefined &&
  Math.ceil(gap.missing / product.packSize) > 1;

/**
 * A second item of the same kind is another colour of the model, else another model in
 * another colour. It is a line of its own: the basket never raises a quantity by itself.
 */
function pickAnother(
  first: ScoredCandidate,
  scored: ScoredCandidate[],
): ScoredCandidate | null {
  const isOtherColor = ({ product }: ScoredCandidate) =>
    product.color !== null && product.color !== first.product.color;
  const closeness = (candidate: ScoredCandidate) =>
    !isOtherColor(candidate) ? 0 : isSameModel(candidate.product, first.product) ? 2 : 1;
  return (
    scored
      .filter(
        (candidate) =>
          candidate.product.category === first.product.category &&
          candidate.product.id !== first.product.id &&
          candidate.product.packSize === first.product.packSize &&
          candidate.score >= first.score - WEIGHTS.seasonMatch,
      )
      .sort((a, b) => closeness(b) - closeness(a) || b.score - a.score)
      .at(0) ?? null
  );
}

interface ScoredCandidate {
  product: Product;
  /** The second item of its kind, beside one already chosen. */
  isAnother?: boolean;
  score: number;
  gap?: CategoryGap;
  trigger: BasketItem['trigger'];
}

function scoreCandidate(
  product: Product,
  profile: CustomerProfile,
  growth: GrowthProjection,
  season: Season,
  gapsByCategory: Map<ProductCategory, CategoryGap>,
): ScoredCandidate {
  const gap = gapsByCategory.get(product.category);
  let score = 0;

  if (gap) {
    const rule = getMilestoneRuleForAge(profile.babyAgeMonths);
    score += gap.isRequired ? WEIGHTS.requiredGap + rule.priority * 2 : WEIGHTS.optionalGap;
  }

  const fit = seasonFit(product.season, season);
  score += fit === 'match' ? WEIGHTS.seasonMatch : WEIGHTS.seasonNeutral;

  const supportsSize = variantForSize(product, growth.recommendedSize) !== null;
  if (supportsSize) score += WEIGHTS.sizeFit;

  if (
    product.ageRange &&
    product.ageRange.maxMonths > profile.babyAgeMonths + LOOKAHEAD_MONTHS
  ) {
    score += WEIGHTS.buysAhead;
  }
  if (profile.preferredCategories.includes(product.category)) {
    score += WEIGHTS.preferredCategory;
  }
  if (product.originalPrice) score += WEIGHTS.discount;
  score += genderScore(product, profile.babyGender);

  const trigger: BasketItem['trigger'] = gap
    ? 'milestone_gap'
    : supportsSize && growth.upgradedFromOwnedSize
      ? 'size_upgrade'
      : fit === 'match'
        ? 'seasonal'
        : 'age_fit';

  return { product, score, gap, trigger };
}

/* -------------------------------------------------------------------------- */
/*                             Basket generation                               */
/* -------------------------------------------------------------------------- */

export interface GenerateBasketOptions {
  /** Live products, read by the caller. */
  catalog: Product[];
  history?: PurchaseHistory[];
  /** Reference date for seasonality. Injectable to keep output deterministic. */
  now?: Date;
  /** Live reading for the customer's city; drives secondary suggestions only. */
  weather?: { temperatureC: number; averageTemperatureC: number; city: string };
  /** Hard cap on primary items. */
  maxItems?: number;
  /** Hard cap on weather-driven secondary suggestions. */
  maxSecondary?: number;
}

/** Temperature drop below the 7-day average that counts as an anomaly, in °C. */
export const COLD_SNAP_THRESHOLD_C = 5;

const roundAgorot = (value: number): number => Math.round(value * 100) / 100;

function toBasketItem(
  candidate: ScoredCandidate,
  profile: CustomerProfile,
  growth: GrowthProjection,
  season: Season,
  history: PurchaseHistory[],
  extra: { temperatureDropC?: number; city?: string } = {},
): BasketItem {
  const tone = getToneForAge(profile.babyAgeMonths);
  const lastSize = history
    .filter((purchase) => purchase.category === candidate.product.category && purchase.size)
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))[0]?.size;
  const outgrownSize =
    lastSize && sizeIndex(lastSize) < sizeIndex(growth.recommendedSize) ? lastSize : undefined;

  const { variant } = chooseVariant(candidate.product, growth.recommendedSize);

  return {
    id: lineId(candidate.product, variant),
    product: candidate.product,
    quantity: 1,
    score: candidate.score,
    reason: candidate.isAnother
      ? 'בחרנו עוד אחד, שיהיה במה להחליף. טוב שתמיד יש אחד נקי במגירה.'
      : buildReason({
          product: candidate.product,
          tone,
          trigger: candidate.trigger,
          gap: candidate.gap,
          growth,
          season,
          outgrownSize,
          ...extra,
        }),
    closesGap: candidate.gap?.category ?? null,
    trigger: candidate.trigger,
    selectedVariant: variant,
    parentAdjusted: false,
  };
}

/**
 * Build a tailored basket for one customer.
 *
 * Primary items come from milestone gaps and generic seasonality. A weather
 * anomaly never enters `items`; it can only add to `secondarySuggestions`.
 */
export function generateBasket(
  profile: CustomerProfile,
  options: GenerateBasketOptions,
): GeneratedBasket {
  const {
    catalog,
    history = PURCHASE_HISTORY.filter((purchase) => purchase.customerId === profile.id),
    now = new Date(),
    weather,
    maxItems = 6,
    maxSecondary = 2,
  } = options;

  const season = getCurrentSeason(now);
  const rule = getMilestoneRuleForAge(profile.babyAgeMonths);
  const growth = getGrowthProjection(profile, history);
  const gaps = analyzeGaps(profile, history);
  const gapsByCategory = new Map(gaps.map((gap) => [gap.category, gap]));

  const eligible = catalog.filter(
    (product) =>
      !ESSENTIALS.includes(product.category) &&
      product.available &&
      chooseVariant(product, growth.recommendedSize).orderable &&
      fitsAgeWindow(product, profile.babyAgeMonths) &&
      fitsGender(product, profile.babyGender) &&
      seasonFit(product.season, season) !== 'clash',
  );

  const scored = eligible
    .map((product) => scoreCandidate(product, profile, growth, season, gapsByCategory))
    .sort((a, b) => b.score - a.score || a.product.id.localeCompare(b.product.id));

  // One kind per category keeps the basket legible; budget is a soft ceiling that
  // never blocks a required milestone gap.
  const budgetCeiling = profile.averageOrderValue * 1.3;
  const usedCategories = new Set<ProductCategory>();
  const chosen: ScoredCandidate[] = [];
  let runningTotal = 0;

  for (const candidate of scored) {
    if (usedCategories.size >= maxItems) break;
    if (usedCategories.has(candidate.product.category)) continue;

    const another = needsAnother(candidate) ? pickAnother(candidate, scored) : null;
    const lineTotal = candidate.product.price + (another?.product.price ?? 0);
    const isRequiredGap = candidate.gap?.isRequired ?? false;

    if (
      !isRequiredGap &&
      runningTotal + lineTotal > budgetCeiling &&
      usedCategories.size >= 3
    ) {
      continue;
    }

    chosen.push(candidate);
    if (another) chosen.push({ ...another, isAnother: true });
    usedCategories.add(candidate.product.category);
    runningTotal += lineTotal;
  }

  // Basics come on top of the suggestion: neither the item cap nor the budget
  // applies, and small packs win over bulk ones.
  const essentials = ESSENTIALS.flatMap((category) => {
    const product = catalog
      .filter(
        (entry) =>
          entry.category === category &&
          entry.available &&
          fitsAgeWindow(entry, profile.babyAgeMonths),
      )
      .sort((a, b) => a.price - b.price || a.id.localeCompare(b.id))
      .at(0);
    return product
      ? [{ product, score: 0, trigger: 'essential' as const, gap: undefined }]
      : [];
  });

  const items = [...chosen, ...essentials].map((candidate) =>
    toBasketItem(candidate, profile, growth, season, history),
  );

  /* --- Secondary layer: weather anomalies, strictly subordinate to the above --- */
  const secondarySuggestions: BasketItem[] = [];
  const temperatureDropC = weather ? weather.averageTemperatureC - weather.temperatureC : 0;

  if (weather && temperatureDropC >= COLD_SNAP_THRESHOLD_C) {
    const alreadyChosen = new Set(items.map((item) => item.product.id));
    const warmCandidates = catalog
      .filter(
        (product) =>
          product.available &&
          chooseVariant(product, growth.recommendedSize).orderable &&
          !alreadyChosen.has(product.id) &&
          fitsAgeWindow(product, profile.babyAgeMonths) &&
          fitsGender(product, profile.babyGender) &&
          (product.season === 'winter' || product.season === 'transitional') &&
          ['outerwear', 'sleep_sack', 'footie', 'hat_accessories'].includes(product.category),
      )
      .map((product) => scoreCandidate(product, profile, growth, 'winter', gapsByCategory))
      .sort((a, b) => b.score - a.score || a.product.id.localeCompare(b.product.id));

    const usedSecondaryCategories = new Set<ProductCategory>();
    for (const candidate of warmCandidates) {
      if (secondarySuggestions.length >= maxSecondary) break;
      if (usedSecondaryCategories.has(candidate.product.category)) continue;
      usedSecondaryCategories.add(candidate.product.category);
      secondarySuggestions.push(
        toBasketItem({ ...candidate, trigger: 'weather' }, profile, growth, season, history, {
          temperatureDropC,
          city: weather.city,
        }),
      );
    }
  }

  const basket: GeneratedBasket = {
    id: `basket-${profile.id}-${profile.babyAgeMonths}m`,
    customerId: profile.id,
    generatedAt: now.toISOString(),
    currentStage: rule.stage,
    upcomingStage: getUpcomingStage(profile.babyAgeMonths),
    babyAgeMonths: profile.babyAgeMonths,
    babyGender: profile.babyGender,
    season,
    items,
    secondarySuggestions,
    growth,
    targetSize: growth.recommendedSize,
    totalPrice: 0,
    totalSavings: 0,
    gapCategories: gaps.filter((gap) => gap.isRequired).map((gap) => gap.category),
    summary: '',
    headline: `הסל של ${profile.babyName} – ${STAGE_LABELS[rule.stage]}`,
  };

  return withRecalculatedTotals({ ...basket, summary: buildSummary(basket, profile, rule) });
}

/** Price of a line: the chosen size, or the lowest one until a size is picked. */
export const itemPrice = (item: BasketItem): number =>
  item.selectedVariant?.price ?? item.product.price;

export const itemOriginalPrice = (item: BasketItem): number | undefined =>
  item.selectedVariant ? item.selectedVariant.originalPrice : item.product.originalPrice;

/** Recompute price fields from the current line items. Pure. */
export function withRecalculatedTotals(basket: GeneratedBasket): GeneratedBasket {
  let totalPrice = 0;
  let totalSavings = 0;
  for (const item of basket.items) {
    const price = itemPrice(item);
    totalPrice += price * item.quantity;
    totalSavings += ((itemOriginalPrice(item) ?? price) - price) * item.quantity;
  }
  return {
    ...basket,
    totalPrice: roundAgorot(totalPrice),
    totalSavings: roundAgorot(totalSavings),
  };
}

function buildSummary(
  basket: GeneratedBasket,
  profile: CustomerProfile,
  rule: MilestoneRule,
): string {
  const tone = getToneForAge(profile.babyAgeMonths);
  const gapText = basket.gapCategories.length
    ? basket.gapCategories.map((category) => CATEGORY_LABELS[category]).join(', ')
    : 'אין פערים פתוחים';
  const sizeLabel = getSizeBand(basket.growth.recommendedSize).label;

  const ageWord =
    profile.babyGender === 'girl' ? 'בת' : profile.babyGender === 'boy' ? 'בן' : 'בגיל';
  const opening =
    tone === 'gentle'
      ? `${profile.babyName} ${ageWord} ${profile.babyAgeMonths} חודשים, בשלב ${rule.title}.`
      : `${profile.babyName} כבר ${ageWord} ${profile.babyAgeMonths} חודשים – ואנחנו בשלב ${rule.title}!`;

  return [
    opening,
    `הסל נבנה לפי ${sizeLabel} ולפי עונת ה${basket.season === 'winter' ? 'חורף' : basket.season === 'summer' ? 'קיץ' : 'מעבר'}.`,
    `הפערים שזוהו: ${gapText}.`,
    rule.parentingTip,
  ].join(' ');
}

/* -------------------------------------------------------------------------- */
/*                          Basket manipulation helpers                        */
/* -------------------------------------------------------------------------- */

/** Set the size of one line, for items whose size only the parent can know. Pure. */
export function selectItemVariant(
  basket: GeneratedBasket,
  itemId: string,
  variant: ProductVariant,
): GeneratedBasket {
  return withRecalculatedTotals({
    ...basket,
    items: basket.items.map((item) =>
      item.id === itemId ? { ...item, selectedVariant: variant, parentAdjusted: true } : item,
    ),
  });
}

export const MAX_QUANTITY = 10;

/** Set how many units of one line to buy. Pure. */
export function setItemQuantity(
  basket: GeneratedBasket,
  itemId: string,
  quantity: number,
): GeneratedBasket {
  const safe = Math.max(1, Math.min(MAX_QUANTITY, Math.round(quantity)));
  return withRecalculatedTotals({
    ...basket,
    items: basket.items.map((item) =>
      item.id === itemId ? { ...item, quantity: safe, parentAdjusted: true } : item,
    ),
  });
}

/**
 * Size as the page speaks of it, with the store's own name beside it: "68 (3-6m)".
 * Only the store's name when the line is not in the basket's size.
 */
export function sizeName(product: Product, variant: ProductVariant, target: SizeCode): string {
  const isTarget =
    variant.ageRange !== null &&
    variant.size !== target &&
    chooseVariant(product, target).variant?.id === variant.id;
  return isTarget ? `${target} (${variant.size})` : (variant.size ?? '');
}

/** Take one line out of the basket. Pure. */
export function removeItem(basket: GeneratedBasket, itemId: string): GeneratedBasket {
  return withRecalculatedTotals({
    ...basket,
    items: basket.items.filter((item) => item.id !== itemId),
  });
}

/** Same size as the line has now when that is in stock, else the basket's size. */
export function variantLike(
  product: Product,
  item: BasketItem,
  targetSize: SizeCode,
): { orderable: boolean; variant: ProductVariant | null } {
  const size = item.selectedVariant?.size;
  const same = size
    ? product.variants.find((variant) => variant.available && variant.size === size)
    : undefined;
  return same ? { orderable: true, variant: same } : chooseVariant(product, targetSize);
}

/** One model in several colours or prints: the store's style number, or its name. */
export const isSameModel = (a: Product, b: Product): boolean =>
  a.category === b.category &&
  a.vendor === b.vendor &&
  ((a.styleCode !== null && a.styleCode === b.styleCode) ||
    (a.modelName !== null && a.modelName !== '' && a.modelName === b.modelName));

/** Other live products of the same kind that are in stock in the line's size. */
export function getAlternatives(
  basket: GeneratedBasket,
  item: BasketItem,
  catalog: Product[],
): Product[] {
  const inBasket = new Set(basket.items.map((entry) => entry.product.id));
  const isMatch = (product: Product) =>
    Number(seasonFit(product.season, basket.season) === 'match');
  return catalog
    .filter(
      (product) =>
        product.category === item.product.category &&
        product.available &&
        !inBasket.has(product.id) &&
        variantLike(product, item, basket.targetSize).orderable &&
        fitsAgeWindow(product, basket.babyAgeMonths) &&
        fitsGender(product, basket.babyGender) &&
        (seasonFit(product.season, basket.season) !== 'clash' ||
          isSameModel(product, item.product)),
    )
    .sort(
      (a, b) =>
        isMatch(b) - isMatch(a) ||
        genderScore(b, basket.babyGender) - genderScore(a, basket.babyGender) ||
        a.id.localeCompare(b.id),
    );
}

export interface ColorOptions {
  /** The very same model in another colour or print. */
  sameModel: Product[];
  /** Different models of the same kind, in a colour other than the current one. */
  similar: Product[];
}

export function getColorOptions(
  basket: GeneratedBasket,
  item: BasketItem,
  catalog: Product[],
): ColorOptions {
  if (ESSENTIALS.includes(item.product.category)) return { sameModel: [], similar: [] };
  const all = getAlternatives(basket, item, catalog);
  return {
    sameModel: all.filter((product) => isSameModel(product, item.product)),
    similar: all.filter(
      (product) =>
        !isSameModel(product, item.product) &&
        product.packSize === item.product.packSize &&
        product.color !== null &&
        product.color !== item.product.color,
    ),
  };
}

/** Swap one line for a product the parent picked, in the line's size. Pure. */
export function replaceItem(
  basket: GeneratedBasket,
  itemId: string,
  product: Product,
): GeneratedBasket {
  return withRecalculatedTotals({
    ...basket,
    items: basket.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            product,
            id: lineId(product, variantLike(product, item, basket.targetSize).variant),
            selectedVariant: variantLike(product, item, basket.targetSize).variant,
            quantity: product.packSize === item.product.packSize ? item.quantity : 1,
            reason:
              isSameModel(product, item.product) && product.color
                ? `אותו דגם, בצבע שבחרתם: ${product.color}.`
                : `בחרתם את הפריט הזה במקום «${item.product.name}».`,
            parentAdjusted: true,
          }
        : item,
    ),
  });
}

export interface ResizeResult {
  basket: GeneratedBasket;
  /** Hebrew confirmation, including anything that had to change. */
  message: string;
}

/**
 * Rebuild the basket for a size the parent picked.
 *
 * A line whose product is out of stock in that size is swapped for another live
 * product of the same category, or removed when there is none, so the basket
 * never holds something that cannot be ordered. Pure.
 */
export function updateBasketSizes(
  basket: GeneratedBasket,
  newSize: SizeCode,
  catalog: Product[],
): ResizeResult {
  const used = new Set(basket.items.map((item) => item.product.id));
  const swapped: string[] = [];
  const removed: string[] = [];

  const items = basket.items.flatMap((item): BasketItem[] => {
    const isSized = item.product.variants.some((variant) => variant.ageRange !== null);
    if (!isSized) return [item];

    const own = variantForSize(item.product, newSize);
    if (own) {
      return [
        {
          ...item,
          id: lineId(item.product, own),
          selectedVariant: own,
          parentAdjusted: true,
        },
      ];
    }

    const substitute = catalog
      .filter(
        (product) =>
          product.category === item.product.category &&
          !used.has(product.id) &&
          variantForSize(product, newSize) !== null &&
          seasonFit(product.season, basket.season) !== 'clash' &&
          fitsGender(product, basket.babyGender),
      )
      .sort(
        (a, b) =>
          (seasonFit(b.season, basket.season) === 'match' ? WEIGHTS.seasonMatch : 0) +
            genderScore(b, basket.babyGender) -
            (seasonFit(a.season, basket.season) === 'match' ? WEIGHTS.seasonMatch : 0) -
            genderScore(a, basket.babyGender) || a.id.localeCompare(b.id),
      )[0];
    if (!substitute) {
      removed.push(item.product.name);
      return [];
    }
    used.add(substitute.id);
    swapped.push(item.product.name);
    return [
      {
        ...item,
        id: lineId(substitute, variantForSize(substitute, newSize)),
        product: substitute,
        selectedVariant: variantForSize(substitute, newSize),
        quantity: 1,
        reason: `«${item.product.name}» לא במלאי במידה שבחרתם, ולכן החלפנו אותו בפריט מאותה קטגוריה.`,
        parentAdjusted: true,
      },
    ];
  });

  return {
    basket: withRecalculatedTotals({ ...basket, items, targetSize: newSize }),
    message: [
      `הסל הותאם ל${getSizeBand(newSize).label}.`,
      ...(swapped.length > 0 ? [`הוחלפו כי המידה אזלה: ${swapped.join(', ')}.`] : []),
      ...(removed.length > 0 ? [`הוסרו כי אין חלופה במלאי: ${removed.join(', ')}.`] : []),
    ].join(' '),
  };
}
