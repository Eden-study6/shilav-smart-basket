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

import {
  CATEGORY_LABELS,
  SEASON_LABELS,
  SIZE_ORDER,
  STAGE_LABELS,
  type BasketItem,
  type BasketModification,
  type BasketModificationResult,
  type CustomerProfile,
  type GeneratedBasket,
  type GrowthProjection,
  type MilestoneRule,
  type ParsedIntent,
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

  const recommendedBand = getSizeBand(recommendedSize);
  const explanation = upgradedFromOwnedSize
    ? `לפי עקומות הגדילה, ${profile.babyName} לובש${profile.babyGender === 'girl' ? 'ת' : ''} כעת ${currentBand.label}. כבר רכשתם פריטים במידה הזו, ולכן הסל מותאם ל${recommendedBand.label} – המידה הבאה בתור.`
    : `לפי עקומות הגדילה, ${profile.babyName} נמצא${profile.babyGender === 'girl' ? 'ת' : ''} כעת ב${currentBand.label}${
        monthsToNextSize !== null && monthsToNextSize <= 2 && nextSize
          ? `, ובעוד כחודשיים צפוי מעבר ל${getSizeBand(nextSize).label}`
          : ''
      }.`;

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
function seasonFit(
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
 * Reason copy switches register with the baby's age.
 *
 * `clinical` (0–6m): parents of newborns are anxious and reading for reassurance,
 * so the copy is authoritative and developmental — thermoregulation, safe sleep,
 * sensory input. `warm` (6–36m): the crisis has passed and the parent is shopping,
 * so the copy is conversational, practical and a little playful.
 */
export type ReasonTone = 'clinical' | 'warm';

/** Age in months at which the copy switches register. */
export const TONE_SWITCH_MONTHS = 6;

export const getToneForAge = (ageMonths: number): ReasonTone =>
  ageMonths < TONE_SWITCH_MONTHS ? 'clinical' : 'warm';

/*
 * These lines sit next to real products, so they speak about the need and never
 * about features of the item, which only the store's own page can state.
 */
const REASON_TEMPLATES: Record<ProductCategory, Record<ReasonTone, string>> = {
  bodysuit: {
    clinical: 'בגד גוף הוא שכבת הבסיס היומית בחודשים הראשונים, ולכן כדאי להחזיק כמה להחלפה.',
    warm: 'בגד גוף הוא הפריט שנגמר הכי מהר בארון – שווה להוסיף לפני הכביסה הבאה.',
  },
  footie: {
    clinical: 'אוברול מלביש את התינוק בפריט אחד ומקל על ההחלפות לאורך היום.',
    warm: 'פריט אחד שפותר את כל הבוקר: לובשים, סוגרים ויוצאים מהבית.',
  },
  crawling_pants: {
    clinical: 'לקראת התנועה העצמאית כדאי מכנסיים נוחים שמכסים את הברכיים.',
    warm: 'הברכיים כבר על הרצפה כל היום – מכנסיים נוחים הם חובה בארון.',
  },
  sleep_sack: {
    clinical: 'שק שינה מחליף שמיכה רופפת במיטה. חשוב לבחור מידה שמתאימה לתינוק.',
    warm: 'שק שינה נשאר במקום גם אחרי חמש התהפכויות. חשוב לבחור מידה מתאימה.',
  },
  feeding_set: {
    clinical: 'לקראת הטעימות הראשונות כדאי להכין כלי אוכל שמיועדים לתינוקות.',
    warm: 'שלב הטעימות מביא איתו הרבה לכלוך – כדאי להיות מוכנים.',
  },
  outerwear: {
    clinical: 'הלבשה בשכבות מאפשרת להתאים את הלבוש כשהטמפרטורה משתנה.',
    warm: 'יוצאים לגן השעשועים? שכבה עליונה שתמיד טוב שיש ליד הדלת.',
  },
  hat_accessories: {
    clinical: 'כובע שימושי ביציאה מהבית, ומומלץ להסיר אותו בתוך הבית ובשינה.',
    warm: 'כובע ליד הדלת חוסך חיפושים בכל יציאה מהבית.',
  },
  socks_shoes: {
    clinical: 'גרביים הולכות לאיבוד מהר, ולכן כדאי להחזיק כמה זוגות.',
    warm: 'רגליים קטנות בתנועה מתמדת – וזוגות שנעלמים בכביסה.',
  },
  bath_care: {
    clinical: 'מגבת מוכנה ליד האמבט מאפשרת לעטוף ולייבש את התינוק מיד אחרי הרחצה.',
    warm: 'הרגע הכי חמוד ביום: יוצאים מהאמבט ישר לתוך המגבת.',
  },
  bedding: {
    clinical: 'חיתולי בד שימושיים לניגוב ולמצע החתלה, וכדאי להחזיק כמה.',
    warm: 'חיתול בד הוא הפריט הכי רב-שימושי בתיק.',
  },
  toys_development: {
    clinical: 'משחק שמותאם לגיל מזמן תנועה, מגע והקשבה.',
    warm: 'משחק חדש שמתאים לגיל ומעסיק גם בבית וגם בדרך.',
  },
  first_walk: {
    clinical: 'לקראת ההליכה כדאי למדוד את כף הרגל לפני שבוחרים נעל.',
    warm: 'הצעדים הראשונים ממש כאן – כדאי למדוד את כף הרגל לפני שבוחרים.',
  },
};

/**
 * Warm copy that would misfire on an older toddler. Applied from 18 months, where
 * "the first taste of sweet potato" is a year out of date.
 */
const LATE_TODDLER_OVERRIDES: Partial<Record<ProductCategory, string>> = {
  feeding_set:
    'הפעוט מתעקש לאכול לבד? כלים בגודל הנכון הופכים את הארוחה להרבה פחות מלחמה.',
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

  const clauses: string[] = [base];

  if (outgrownSize) {
    clauses.push(
      `קניתם ${CATEGORY_LABELS[product.category]} במידה ${outgrownSize}, ועכשיו צריך ${growth.recommendedSize}.`,
    );
  } else if (trigger === 'milestone_gap' && gap) {
    clauses.push(
      tone === 'clinical'
        ? `הפריט משלים פער בקטגוריית ${CATEGORY_LABELS[gap.category]} עבור השלב הנוכחי.`
        : `הוא משלים את ${CATEGORY_LABELS[gap.category]} שעוד חסרים לשלב הזה.`,
    );
  }

  if (trigger === 'size_upgrade' || (supportsSize && growth.upgradedFromOwnedSize)) {
    clauses.push(
      tone === 'clinical'
        ? `המידה הנוכחית כבר מכוסה ברכישות קודמות, ולכן ההמלצה היא ${sizeLabel}.`
        : `כבר קניתם במידה הקודמת – הפעם עולים ל${sizeLabel}, לפני שהנוכחית נהיית קטנה.`,
    );
  }

  if (trigger === 'weather' && temperatureDropC !== undefined) {
    const drop = Math.round(temperatureDropC);
    clauses.push(
      tone === 'clinical'
        ? `נרשמה ירידה של כ-${drop} מעלות מהממוצע ב${city ?? 'אזור מגוריכם'}; שכבה נוספת מומלצת עד להתייצבות מזג האוויר.`
        : `צנח פתאום ב-${drop} מעלות ב${city ?? 'אזור שלכם'} – שווה שכבה נוספת בהישג יד.`,
    );
  }

  if (product.season === season) {
    clauses.push(`מתאים ל${SEASON_LABELS[season]}.`);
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
} as const;

/**
 * Age check. Sized clothing is decided by its size instead. An unstated age is
 * allowed and labelled in the UI, except for toys: small parts make "unknown"
 * unsafe, and buying ahead of the stated age is not offered either.
 */
function fitsAgeWindow(product: Product, ageMonths: number): boolean {
  if (SIZED_CATEGORIES.has(product.category)) return true;
  const isToy = product.category === 'toys_development';
  if (!product.ageRange) return !isToy;
  const lookahead = isToy ? 0 : LOOKAHEAD_MONTHS;
  return (
    product.ageRange.minMonths <= ageMonths + lookahead &&
    product.ageRange.maxMonths > ageMonths
  );
}

const fitsGender = (product: Product, babyGender: Product['gender']): boolean =>
  product.gender === null ||
  product.gender === 'unisex' ||
  babyGender === 'unisex' ||
  product.gender === babyGender;

/**
 * The size to put in the basket. `null` with `orderable: true` means the parent
 * has to choose (shoe sizes); `orderable: false` means nothing in stock fits.
 */
function chooseVariant(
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
const quantityFor = (product: Product, missing: number): number =>
  REPEATABLE.has(product.category)
    ? Math.max(1, Math.min(2, Math.ceil(missing / product.packSize)))
    : 1;

interface ScoredCandidate {
  product: Product;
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
    score += gap.isRequired
      ? WEIGHTS.requiredGap + rule.priority * 2
      : WEIGHTS.optionalGap;
  }

  const fit = seasonFit(product.season, season);
  score += fit === 'match' ? WEIGHTS.seasonMatch : WEIGHTS.seasonNeutral;

  const supportsSize = variantForSize(product, growth.recommendedSize) !== null;
  if (supportsSize) score += WEIGHTS.sizeFit;

  if (product.ageRange && product.ageRange.maxMonths > profile.babyAgeMonths + LOOKAHEAD_MONTHS) {
    score += WEIGHTS.buysAhead;
  }
  if (profile.preferredCategories.includes(product.category)) {
    score += WEIGHTS.preferredCategory;
  }
  if (product.originalPrice) score += WEIGHTS.discount;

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

  return {
    product: candidate.product,
    quantity: quantityFor(candidate.product, candidate.gap?.missing ?? 1),
    score: candidate.score,
    reason: buildReason({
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
    selectedVariant: chooseVariant(candidate.product, growth.recommendedSize).variant,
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
      product.available &&
      chooseVariant(product, growth.recommendedSize).orderable &&
      fitsAgeWindow(product, profile.babyAgeMonths) &&
      fitsGender(product, profile.babyGender) &&
      seasonFit(product.season, season) !== 'clash',
  );

  const scored = eligible
    .map((product) => scoreCandidate(product, profile, growth, season, gapsByCategory))
    .sort((a, b) => b.score - a.score || a.product.id.localeCompare(b.product.id));

  // One SKU per category keeps the basket legible; budget is a soft ceiling that
  // never blocks a required milestone gap.
  const budgetCeiling = profile.averageOrderValue * 1.3;
  const usedCategories = new Set<ProductCategory>();
  const chosen: ScoredCandidate[] = [];
  let runningTotal = 0;

  for (const candidate of scored) {
    if (chosen.length >= maxItems) break;
    if (usedCategories.has(candidate.product.category)) continue;

    const quantity = quantityFor(candidate.product, candidate.gap?.missing ?? 1);
    const lineTotal = candidate.product.price * quantity;
    const isRequiredGap = candidate.gap?.isRequired ?? false;

    if (!isRequiredGap && runningTotal + lineTotal > budgetCeiling && chosen.length >= 3) {
      continue;
    }

    chosen.push(candidate);
    usedCategories.add(candidate.product.category);
    runningTotal += lineTotal;
  }

  const items = chosen.map((candidate) =>
    toBasketItem(candidate, profile, growth, season, history),
  );

  /* --- Secondary layer: weather anomalies, strictly subordinate to the above --- */
  const secondarySuggestions: BasketItem[] = [];
  const temperatureDropC = weather
    ? weather.averageTemperatureC - weather.temperatureC
    : 0;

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
          ['outerwear', 'sleep_sack', 'footie', 'hat_accessories'].includes(
            product.category,
          ),
      )
      .map((product) => scoreCandidate(product, profile, growth, 'winter', gapsByCategory))
      .sort((a, b) => b.score - a.score || a.product.id.localeCompare(b.product.id));

    const usedSecondaryCategories = new Set<ProductCategory>();
    for (const candidate of warmCandidates) {
      if (secondarySuggestions.length >= maxSecondary) break;
      if (usedSecondaryCategories.has(candidate.product.category)) continue;
      usedSecondaryCategories.add(candidate.product.category);
      secondarySuggestions.push(
        toBasketItem(
          { ...candidate, trigger: 'weather' },
          profile,
          growth,
          season,
          history,
          { temperatureDropC, city: weather.city },
        ),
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
    tone === 'clinical'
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
  productId: string,
  variant: ProductVariant,
): GeneratedBasket {
  return withRecalculatedTotals({
    ...basket,
    items: basket.items.map((item) =>
      item.product.id === productId
        ? { ...item, selectedVariant: variant, parentAdjusted: true }
        : item,
    ),
  });
}

/** Take one line out of the basket. Pure. */
export function removeItem(basket: GeneratedBasket, productId: string): GeneratedBasket {
  return withRecalculatedTotals({
    ...basket,
    items: basket.items.filter((item) => item.product.id !== productId),
  });
}

/** Other live products of the same kind that are in stock in the basket's size. */
export function getAlternatives(
  basket: GeneratedBasket,
  item: BasketItem,
  catalog: Product[],
  limit = 9,
): Product[] {
  const inBasket = new Set(basket.items.map((entry) => entry.product.id));
  const isMatch = (product: Product) => Number(seasonFit(product.season, basket.season) === 'match');
  return catalog
    .filter(
      (product) =>
        product.category === item.product.category &&
        product.available &&
        !inBasket.has(product.id) &&
        chooseVariant(product, basket.targetSize).orderable &&
        fitsAgeWindow(product, basket.babyAgeMonths) &&
        fitsGender(product, item.product.gender) &&
        seasonFit(product.season, basket.season) !== 'clash',
    )
    .sort((a, b) => isMatch(b) - isMatch(a) || a.id.localeCompare(b.id))
    .slice(0, limit);
}

/** Swap one line for a product the parent picked, in the basket's size. Pure. */
export function replaceItem(
  basket: GeneratedBasket,
  productId: string,
  product: Product,
): GeneratedBasket {
  return withRecalculatedTotals({
    ...basket,
    items: basket.items.map((item) =>
      item.product.id === productId
        ? {
            ...item,
            product,
            selectedVariant: chooseVariant(product, basket.targetSize).variant,
            quantity: quantityFor(product, item.quantity * item.product.packSize),
            reason: `בחרתם את הפריט הזה במקום «${item.product.name}».`,
            parentAdjusted: true,
          }
        : item,
    ),
  });
}

/**
 * Demo-only incentive for buying the complete basket. Shilav does not know about
 * it, so every place that shows it must say it is a demo.
 */
export const FULL_BASKET_DISCOUNT = 0.05;

/** The discount in ILS, earned while nothing was taken out of the suggested basket. */
export const fullBasketDiscount = (basket: GeneratedBasket, fullCount: number): number =>
  basket.items.length > 0 && basket.items.length >= fullCount
    ? roundAgorot(basket.totalPrice * FULL_BASKET_DISCOUNT)
    : 0;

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
    if (own) return [{ ...item, selectedVariant: own, parentAdjusted: true }];

    const substitute = catalog
      .filter(
        (product) =>
          product.category === item.product.category &&
          !used.has(product.id) &&
          variantForSize(product, newSize) !== null &&
          seasonFit(product.season, basket.season) !== 'clash' &&
          fitsGender(product, item.product.gender),
      )
      .sort(
        (a, b) =>
          Number(seasonFit(b.season, basket.season) === 'match') -
            Number(seasonFit(a.season, basket.season) === 'match') ||
          a.id.localeCompare(b.id),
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
        product: substitute,
        selectedVariant: variantForSize(substitute, newSize),
        quantity: quantityFor(substitute, item.quantity * item.product.packSize),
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

/* ------------------------ Natural-language modification ------------------- */

/** Attributes the parser understands, and the Hebrew stems that signal them. */
const ATTRIBUTE_LEXICON: Array<{ attribute: string; stems: string[] }> = [
  { attribute: 'short', stems: ['קצר'] },
  { attribute: 'long', stems: ['ארוך', 'ארוכ'] },
  { attribute: 'summer', stems: ['קיץ', 'קיצי'] },
  { attribute: 'winter', stems: ['חורף', 'חמים', 'מחמם'] },
  { attribute: 'organic', stems: ['אורגני'] },
  { attribute: 'cotton', stems: ['כותנה'] },
];

/** Hebrew stems that identify a product category. Longest stem wins. */
const CATEGORY_LEXICON: Array<{ category: ProductCategory; stems: string[] }> = [
  { category: 'bodysuit', stems: ['בגד גוף', 'בגדי גוף'] },
  { category: 'footie', stems: ['אוברול', 'סרבל', 'רגליות'] },
  { category: 'crawling_pants', stems: ['מכנס', 'טרנינג', 'לגינגס'] },
  { category: 'sleep_sack', stems: ['שק שינה', 'שקי שינה'] },
  { category: 'feeding_set', stems: ['האכלה', 'גמילה', 'סינר', 'כוס', 'כלי אוכל'] },
  { category: 'outerwear', stems: ['מעיל', "ז'קט", 'סוודר', 'הלבשה עליונה'] },
  { category: 'hat_accessories', stems: ['כובע'] },
  { category: 'socks_shoes', stems: ['גרב'] },
  { category: 'first_walk', stems: ['נעל'] },
  { category: 'bath_care', stems: ['מגבת', 'רחצה'] },
  { category: 'bedding', stems: ['שמיכ', 'מצע', 'חיתול'] },
  { category: 'toys_development', stems: ['צעצוע', 'קובי'] },
];

const REJECTION_MARKERS = [
  'לא רוצה',
  'לא רוצים',
  'לא צריך',
  'לא צריכה',
  'לא מעוניין',
  'לא מתאים',
  'להוריד',
  'תוריד',
  'תורידי',
  'להסיר',
  'בלי',
  'מיותר',
];

const PREFERENCE_MARKERS = [
  'מעדיפה',
  'מעדיף',
  'במקום',
  'תוסיף',
  'תוסיפי',
  'אשמח',
  'עדיף',
  'רוצה דווקא',
];

/** Attribute pairs the parser can flip when only one side is stated. */
const OPPOSITE_ATTRIBUTE: Record<string, string> = {
  short: 'long',
  long: 'short',
  summer: 'winter',
  winter: 'summer',
};

/**
 * Hebrew final letters (ך ם ן ף ץ) appear only at the end of a word, so the stem
 * "חורף" never substring-matches "חורפיים". Folding finals to their base form
 * lets one stem cover every inflection of a word.
 */
const foldFinals = (text: string): string =>
  text
    .replace(/\u05da/g, '\u05db')
    .replace(/\u05dd/g, '\u05de')
    .replace(/\u05df/g, '\u05e0')
    .replace(/\u05e3/g, '\u05e4')
    .replace(/\u05e5/g, '\u05e6');

const containsAny = (text: string, needles: string[]): boolean => {
  const haystack = foldFinals(text);
  return needles.some((needle) => haystack.includes(foldFinals(needle)));
};

const attributesIn = (text: string): string[] =>
  ATTRIBUTE_LEXICON.filter((entry) => containsAny(text, entry.stems)).map(
    (entry) => entry.attribute,
  );

const categoriesIn = (text: string): ProductCategory[] =>
  CATEGORY_LEXICON.filter((entry) => containsAny(text, entry.stems)).map(
    (entry) => entry.category,
  );

/** Does a product carry this attribute? */
function productHasAttribute(product: Product, attribute: string): boolean {
  switch (attribute) {
    case 'short':
    case 'long':
      return product.garmentLength === attribute;
    case 'summer':
    case 'winter':
      return product.season === attribute;
    default: {
      const entry = ATTRIBUTE_LEXICON.find((item) => item.attribute === attribute);
      if (!entry) return false;
      const haystack = `${product.name} ${product.materials.join(' ')}`;
      return containsAny(haystack, entry.stems);
    }
  }
}

/**
 * Parse a short Hebrew instruction into rejected/preferred attributes.
 *
 * Deliberately rule-based rather than model-backed: the vocabulary of basket
 * edits is small and closed, and a lexicon keeps the engine pure, offline and
 * deterministic. Clauses are split on commas and on "אבל"/"אלא", then each
 * clause is classified as a rejection or a preference by its marker phrase.
 */
export function parseBasketInstruction(query: string): ParsedIntent {
  const normalized = query.replace(/[.!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
  const clauses = normalized
    .split(/,| אבל | אלא /)
    .map((clause) => clause.trim())
    .filter(Boolean);

  const rejected = new Set<string>();
  const preferred = new Set<string>();
  const categories = new Set<ProductCategory>();
  let sawPreferenceMarker = false;

  for (const clause of clauses) {
    categoriesIn(clause).forEach((category) => categories.add(category));
    const attributes = attributesIn(clause);
    const isRejection = containsAny(clause, REJECTION_MARKERS);
    const isPreference = containsAny(clause, PREFERENCE_MARKERS);
    if (isPreference) sawPreferenceMarker = true;

    if (isRejection && !isPreference) {
      attributes.forEach((attribute) => rejected.add(attribute));
    } else if (isPreference && !isRejection) {
      attributes.forEach((attribute) => preferred.add(attribute));
    } else if (isRejection && isPreference) {
      // "לא רוצה קצר אלא ארוך" inside one clause: first attribute is the reject.
      attributes.forEach((attribute, index) =>
        index === 0 ? rejected.add(attribute) : preferred.add(attribute),
      );
    }
  }

  // A stated preference implies rejecting its opposite, and vice versa.
  for (const attribute of preferred) {
    const opposite = OPPOSITE_ATTRIBUTE[attribute];
    if (opposite && !preferred.has(opposite)) rejected.add(opposite);
  }
  if (preferred.size === 0 && sawPreferenceMarker) {
    for (const attribute of rejected) {
      const opposite = OPPOSITE_ATTRIBUTE[attribute];
      if (opposite && !rejected.has(opposite)) preferred.add(opposite);
    }
  }
  for (const attribute of preferred) rejected.delete(attribute);

  return {
    rejected: [...rejected],
    preferred: [...preferred],
    categories: [...categories],
    removeOnly: preferred.size === 0,
  };
}

/** Pick the best catalog replacement for an item the parent rejected. */
function findReplacement(
  removed: BasketItem,
  intent: ParsedIntent,
  basket: GeneratedBasket,
  catalog: Product[],
): Product | undefined {
  const inBasket = new Set([
    ...basket.items.map((item) => item.product.id),
    ...basket.secondarySuggestions.map((item) => item.product.id),
  ]);

  return catalog
    .filter(
      (product) =>
        product.id !== removed.product.id &&
        product.category === removed.product.category &&
        product.available &&
        chooseVariant(product, basket.targetSize).orderable &&
        fitsGender(product, removed.product.gender) &&
        !inBasket.has(product.id) &&
        fitsAgeWindow(product, basket.babyAgeMonths) &&
        intent.preferred.every((attribute) => productHasAttribute(product, attribute)) &&
        !intent.rejected.some((attribute) => productHasAttribute(product, attribute)),
    )
    .sort((a, b) => {
      const seasonRank = (product: Product) =>
        seasonFit(product.season, basket.season) === 'match' ? 0 : 1;
      return (
        seasonRank(a) - seasonRank(b) ||
        a.id.localeCompare(b.id)
      );
    })[0];
}

/**
 * Apply a free-text Hebrew instruction to a basket.
 *
 * Example: "לא רוצה מכנסיים קצרים לקיץ, מעדיפה ארוכים" removes the short summer
 * pants and swaps in the best long-legged alternative from the same category.
 * Pure: returns a new basket alongside a description of every change.
 */
export function modifyBasketWithNaturalLanguage(
  basket: GeneratedBasket,
  query: string,
  catalog: Product[],
): BasketModificationResult {
  const intent = parseBasketInstruction(query);
  const modifications: BasketModification[] = [];

  const inTargetCategory = (item: BasketItem) =>
    intent.categories.length === 0 || intent.categories.includes(item.product.category);

  const categoryScoped = basket.items.filter(inTargetCategory);

  // Prefer lines that match every rejected attribute; fall back to any match.
  let doomed = categoryScoped.filter(
    (item) =>
      intent.rejected.length > 0 &&
      intent.rejected.every((attribute) => productHasAttribute(item.product, attribute)),
  );
  if (doomed.length === 0 && intent.rejected.length > 0) {
    doomed = categoryScoped.filter((item) =>
      intent.rejected.some((attribute) => productHasAttribute(item.product, attribute)),
    );
  }
  // "תורידי את המכנסיים" — a category with no attributes at all.
  if (doomed.length === 0 && intent.rejected.length === 0 && intent.categories.length > 0) {
    doomed = categoryScoped;
  }

  const doomedIds = new Set(doomed.map((item) => item.product.id));
  let items = basket.items.filter((item) => !doomedIds.has(item.product.id));

  for (const removed of doomed) {
    const replacement = intent.removeOnly
      ? undefined
      : findReplacement(removed, intent, { ...basket, items }, catalog);

    if (!replacement) {
      modifications.push({
        action: 'removed',
        removedProductId: removed.product.id,
        explanation: `הסרנו מהסל: ${removed.product.name}.`,
      });
      continue;
    }

    const tone = getToneForAge(basket.babyAgeMonths);
    items = [
      ...items,
      {
        product: replacement,
        quantity: quantityFor(replacement, removed.quantity * removed.product.packSize),
        score: removed.score,
        reason: `${buildReason({
          product: replacement,
          tone,
          trigger: removed.trigger,
          gap: undefined,
          growth: basket.growth,
          season: basket.season,
        })} החלפנו לבקשתכם את «${removed.product.name}».`,
        closesGap: removed.closesGap,
        trigger: removed.trigger,
        selectedVariant: chooseVariant(replacement, basket.targetSize).variant,
        parentAdjusted: true,
      },
    ];

    modifications.push({
      action: 'swapped',
      removedProductId: removed.product.id,
      addedProductId: replacement.id,
      explanation: `החלפנו «${removed.product.name}» ב«${replacement.name}».`,
    });
  }

  const understood = modifications.length > 0;
  const message = understood
    ? `עדכנו את הסל: ${modifications.map((change) => change.explanation).join(' ')}`
    : intent.rejected.length === 0 && intent.categories.length === 0
      ? 'לא הצלחנו להבין את הבקשה. אפשר לנסח למשל: "לא רוצה מכנסיים קצרים, מעדיפה ארוכים".'
      : 'לא נמצאו בסל פריטים שתואמים לבקשה, ולכן הסל נשאר ללא שינוי.';

  return {
    basket: understood ? withRecalculatedTotals({ ...basket, items }) : basket,
    modifications,
    intent,
    understood,
    message,
  };
}
