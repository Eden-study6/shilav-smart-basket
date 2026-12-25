/**
 * Campaign engine — builds every outbound campaign proposal, in two streams.
 *
 *   1. LIFECYCLE (primary) — the heart of the product: since the last purchase the
 *      child moved up a size and the season turned. `detectLifecycleCampaigns`
 *      compares the two dates and builds one message that tells both.
 *
 *   2. ANOMALY (secondary, reactive) — cold snaps and heatwaves, in their own
 *      queue. Runs only when a real weather reading is passed in; none is
 *      connected yet, so the stream is empty and the UI hides it. Stock-surplus
 *      campaigns were removed: the store does not publish stock quantities.
 *
 * Human-in-the-loop is a hard constraint, not a setting. Every detector can only
 * ever produce proposals in `pending_approval`; there is no code path from a
 * detection to a dispatch. A campaign reaches `sent` only after a named reviewer
 * calls `approveCampaign` and then `markCampaignSent`, and every transition is
 * appended to an immutable audit trail.
 *
 * All functions are pure: they take state and return new state.
 */

import {
  SIZE_ORDER,
  type Campaign,
  type CampaignAudience,
  type CampaignAuditEntry,
  type CampaignCopy,
  type CampaignEvidence,
  type CampaignStream,
  type CampaignType,
  type CampaignWording,
  type CustomerProfile,
  type Product,
  type SizeCode,
  type WeatherSnapshot,
} from './types';
import { getPurchaseHistoryForCustomer } from './demoProfiles';
import { ageMoment, forChild, nowAge, seasonCare } from './story';
import { ageText, monthsText, seasonMoment, seasonName } from './season';
import { generateBasket, getGrowthProjection } from './engine';

/* -------------------------------------------------------------------------- */
/*                                 Thresholds                                  */
/* -------------------------------------------------------------------------- */

/** Signals that define the routine, high-volume lifecycle stream. */
export const LIFECYCLE_THRESHOLDS = {
  /** Months since the last order before a parent counts as drifting. */
  minMonthsSinceLastPurchase: 2.5,
} as const;

/** Signals that define the reactive anomaly stream. */
export const DETECTION_THRESHOLDS = {
  /** Degrees below the 7-day average that count as a cold snap. */
  coldSnapDropC: 5,
  /** A drop this large is treated as high severity. */
  severeColdSnapDropC: 9,
  /** Absolute temperature below which any drop matters for babies. */
  coldAbsoluteC: 18,
  /** Degrees above the 7-day average that count as a heatwave. */
  heatwaveRiseC: 5,
  /** Absolute temperature above which heat matters for babies. */
  hotAbsoluteC: 33,
} as const;

/**
 * Unit economics for the revenue projection, calibrated to Israeli baby retail.
 *
 * The two streams sell fundamentally different things, so they cannot share a
 * single conversion rate or order value:
 *
 *   LIFECYCLE — a parent whose baby has outgrown a size has to buy; the order is
 *   a full seasonal base wardrobe (5-8 staples), so AOV is high and WhatsApp
 *   conversion is strong.
 *
 *   ANOMALY — a cold snap is a nudge, not a need. Most parents make do with what
 *   they own, so the segment is one city rather than the whole base, the order is
 *   a single impulse item (an extra fleece, a thermal sleep suit), and conversion
 *   is much lower.
 *
 * `matchedInSample` is real. Everything else is an ESTIMATE derived from these
 * constants; the dashboard shows the full arithmetic so a reviewer can judge it.
 * Replace the multipliers with real CRM segment counts before trusting the money.
 */
export const UNIT_ECONOMICS = {
  lifecycle: {
    /** Each matched profile in the seeded sample stands for this many real parents. */
    customersPerSampledParent: 620,
    /** Milestone segments span the active base, not one city. */
    segmentSize: { min: 1_200, max: 2_500 },
    /** Full seasonal wardrobe refresh, 5-8 staple items. */
    averageOrderValue: { min: 380, max: 480 },
    /** Highest where the need is most concrete — the baby no longer fits the size. */
    conversionRate: {
      growth_milestone: 0.18,
      season_shift: 0.15,
    },
  },
  anomaly: {
    /** Reactive segments are localised to the affected city. */
    customersPerSampledParent: 150,
    segmentSize: { min: 80, max: 160 },
    /** A single emergency item, not a wardrobe. */
    averageOrderValue: { min: 120, max: 160 },
    /** Lower urgency to buy anything new at all. */
    conversionRate: {
      cold_snap: 0.08,
      heatwave: 0.06,
    },
  },
} as const;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Median is used over mean so one expensive coat cannot skew an impulse AOV. */
function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/**
 * Size a segment and project its revenue: reach x conversion x order value.
 *
 * Lifecycle order value comes from actually running the basket engine for the
 * matched parents; anomaly order value is the median price of the promoted SKUs,
 * since those campaigns sell one item. Both are clamped into the calibrated band
 * for their stream so a thin sample cannot produce an implausible figure.
 */
function buildAudience(params: {
  stream: CampaignStream;
  type: CampaignType;
  matched: CustomerProfile[];
  now: Date;
  /** Live products the engine builds baskets from. */
  catalog: Product[];
  /** Promoted SKUs — required for anomaly campaigns, unused for lifecycle. */
  products?: Product[];
}): CampaignAudience {
  const { stream, type, matched, now, catalog, products = [] } = params;
  const model = stream === 'lifecycle' ? UNIT_ECONOMICS.lifecycle : UNIT_ECONOMICS.anomaly;

  const estimatedReach = Math.round(
    clamp(
      matched.length * model.customersPerSampledParent,
      model.segmentSize.min,
      model.segmentSize.max,
    ),
  );

  const rawOrderValue =
    stream === 'lifecycle'
      ? // What these parents would actually be sold, straight from the engine.
        median(matched.map((customer) => generateBasket(customer, { now, catalog }).totalPrice))
      : // One item off the promoted shelf.
        median(products.map((product) => product.price));

  const averageOrderValue = round2(
    clamp(rawOrderValue, model.averageOrderValue.min, model.averageOrderValue.max),
  );

  const conversionRates: Record<string, number> = model.conversionRate;
  const assumedConversionRate = conversionRates[type] ?? 0.1;

  return {
    matchedInSample: matched.length,
    estimatedReach,
    assumedConversionRate,
    averageBasketValue: averageOrderValue,
    aovBasis: stream === 'lifecycle' ? 'seasonal_wardrobe' : 'single_item',
    projectedRevenue: Math.round(estimatedReach * assumedConversionRate * averageOrderValue),
  };
}

/** Categories that answer a cold snap. */
const WARM_CATEGORIES = ['outerwear', 'sleep_sack', 'footie', 'hat_accessories'] as const;

/** Categories that answer a heatwave. */
const COOL_CATEGORIES = [
  'hat_accessories',
  'bodysuit',
  'crawling_pants',
  'sleep_sack',
] as const;

const nowIso = (now: Date): string => now.toISOString();

const auditEntry = (
  at: string,
  action: CampaignAuditEntry['action'],
  actor: string,
  note: string,
): CampaignAuditEntry => ({ at, action, actor, note });

const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.44;

/** Whole-ish months between two dates, to one decimal place. */
export function monthsBetween(from: string | Date, to: Date): number {
  const fromDate = typeof from === 'string' ? new Date(from) : from;
  return Math.round(((to.getTime() - fromDate.getTime()) / MS_PER_MONTH) * 10) / 10;
}

/* -------------------------------------------------------------------------- */
/*                     Lifecycle stream (primary, high volume)                 */
/* -------------------------------------------------------------------------- */

/** What changed for one child since the last purchase. */
export interface LifecycleSignals {
  customer: CustomerProfile;
  monthsSincePurchase: number;
  isLapsed: boolean;
  /** Size of the last clothes bought, when it is now too small. */
  fromSize: SizeCode | null;
  toSize: SizeCode;
  /** Season at the last purchase, when it is a different one now. */
  fromSeason: string | null;
  toSeason: string;
}

/** Compare the last purchase with today: size against size, season against season. */
export function getLifecycleSignals(customer: CustomerProfile, now: Date): LifecycleSignals {
  const monthsSincePurchase = monthsBetween(customer.lastPurchaseDate, now);
  const toSize = getGrowthProjection(customer).currentSize;
  const lastSize = getPurchaseHistoryForCustomer(customer.id)
    .filter((purchase) => purchase.size !== null)
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))[0]?.size;
  const toSeason = seasonName(now);
  const boughtIn = seasonName(new Date(`${customer.lastPurchaseDate}T12:00:00Z`));

  return {
    customer,
    monthsSincePurchase,
    isLapsed: monthsSincePurchase >= LIFECYCLE_THRESHOLDS.minMonthsSinceLastPurchase,
    fromSize:
      lastSize && SIZE_ORDER.indexOf(lastSize) < SIZE_ORDER.indexOf(toSize) ? lastSize : null,
    toSize,
    fromSeason: boughtIn !== toSeason ? boughtIn : null,
    toSeason,
  };
}

/*
 * Wording rules, from the research behind them:
 * - Speak to a feeling every parent knows (time flies), then tell what we prepared.
 * - The parent is doing well. No guilt, fear or "you must": with parents those backfire.
 * - Size and season stay one story: a small memory from last time, and what fits now.
 * - "מחכה לך": wording that something is already yours did best in large text-message trials.
 * - No prices, discounts or urgency. Promotions have their own place.
 * - Nothing gendered about the parent, because the profile does not say.
 */
const OPENING = '{{parentName}}, איך הזמן טס ❤️';
const WAITING = 'הסל של {{babyName}} מחכה לך כאן.';

const WORDINGS = {
  sizeAndSeason: [
    {
      label: 'מהלב (מומלץ)',
      message: `${OPENING}\nרק ב{{fromSeason}} קנית ל{{babyName}} בגדים במידה {{fromSize}}, והנה {{nowAge}}. {{ageMoment}}\nבחרנו {{forChild}} בגדים ל{{toSeason}} בול במידה {{itsNewSize}}, {{seasonCare}}.\n${WAITING}`,
    },
    {
      label: 'קצר וחם',
      message: `{{parentName}}, הבגדים של {{babyName}} מה{{fromSeason}} כבר מספרים כמה זמן עבר ❤️\nבחרנו {{forChild}} בגדים ל{{toSeason}} בול במידה {{itsNewSize}}, {{seasonCare}}.\n${WAITING}`,
    },
    {
      label: 'שמנו לב',
      message: `היי {{parentName}}, שמנו לב שעברו {{timeSincePurchase}} מאז הקנייה האחרונה, והבגדים של {{babyName}} בטח כבר קצת קטנים ❤️\n{{seasonMoment}} הכנו {{forChild}} סל אישי במידה {{toSize}}, {{seasonCare}}.\nהוא מחכה לך כאן.`,
    },
  ],
  sizeOnly: [
    {
      label: 'מהלב (מומלץ)',
      message: `${OPENING}\nלפני {{timeSincePurchase}} קנית ל{{babyName}} בגדים במידה {{fromSize}}, והנה {{nowAge}}. {{ageMoment}}\nבחרנו {{forChild}} בגדים בול במידה {{itsNewSize}}, {{seasonCare}}.\n${WAITING}`,
    },
  ],
  seasonOnly: [
    {
      label: 'מהלב (מומלץ)',
      message: `${OPENING}\nעוד עונה עברה, והנה {{nowAge}}. {{ageMoment}}\nבחרנו {{forChild}} בגדים ל{{toSeason}} במידה {{toSize}}, {{seasonCare}}.\n${WAITING}`,
    },
  ],
} satisfies Record<string, CampaignWording[]>;

/** One message covers babies and toddlers, but their baskets differ, so they are approved apart. */
const AGE_GROUPS = [
  { label: 'הקטנטנים', fits: (months: number) => months < 12 },
  { label: 'הפעוטות', fits: (months: number) => months >= 12 },
];

/**
 * Build the growth campaigns.
 *
 * A family gets a message only when something changed since the last purchase: the
 * child moved up a size, the season turned, or (usually) both. With no change there
 * is nothing true to say, so there is no "we miss you" campaign.
 */
export function detectLifecycleCampaigns(options: {
  customers: CustomerProfile[];
  catalog: Product[];
  now?: Date;
}): Campaign[] {
  const { customers, catalog, now = new Date() } = options;
  const detectedAt = nowIso(now);
  const season = seasonName(now);

  const lapsed = customers
    .filter((customer) => customer.marketingOptIn)
    .map((customer) => getLifecycleSignals(customer, now))
    .filter((signals) => signals.isLapsed);

  const changes = [
    {
      id: 'size-season',
      type: 'growth_milestone',
      title: `גדלו, וה${season} כבר כאן`,
      trigger: 'עלו מידה, והעונה התחלפה מאז הקנייה האחרונה.',
      wordings: WORDINGS.sizeAndSeason,
      matches: (s: LifecycleSignals) => s.fromSize !== null && s.fromSeason !== null,
    },
    {
      id: 'size',
      type: 'growth_milestone',
      title: 'גדלו',
      trigger: 'עלו מידה מאז הקנייה האחרונה.',
      wordings: WORDINGS.sizeOnly,
      matches: (s: LifecycleSignals) => s.fromSize !== null && s.fromSeason === null,
    },
    {
      id: 'season',
      type: 'season_shift',
      title: `כבר מחכים לבגדי ה${season}`,
      trigger: 'העונה התחלפה מאז הקנייה האחרונה.',
      wordings: WORDINGS.seasonOnly,
      matches: (s: LifecycleSignals) => s.fromSize === null && s.fromSeason !== null,
    },
  ] satisfies Array<{ type: CampaignType; [key: string]: unknown }>;

  return changes.flatMap((change) =>
    AGE_GROUPS.flatMap((group, groupIndex): Campaign[] => {
      const members = lapsed.filter(
        (signals) => change.matches(signals) && group.fits(signals.customer.babyAgeMonths),
      );
      if (members.length === 0) return [];

      const matched = members.map((signals) => signals.customer);
      const minMonths = Math.floor(Math.min(...members.map((s) => s.monthsSincePurchase)));
      const copy: CampaignCopy = {
        title: `${group.label} ${change.title}`,
        message: change.wordings[0].message,
        ctaLabel: 'לראות מה בחרנו',
      };
      return [
        {
          id: `camp-life-${change.id}-${groupIndex}`,
          stream: 'lifecycle',
          type: change.type,
          segment: {
            label: copy.title,
            triggers: [change.trigger, `לפחות ${monthsText(minMonths)} מהקנייה האחרונה`],
          },
          audience: buildAudience({
            stream: 'lifecycle',
            type: change.type,
            matched,
            now,
            catalog,
          }),
          previewCustomerId: matched[0].id,
          copy,
          originalCopy: { ...copy },
          wordings: change.wordings,
          productIds: [],
          targetCustomerIds: matched.map((customer) => customer.id),
          status: 'pending_approval',
          detectedAt,
          triggerReason: change.trigger,
          evidence: {
            lifecycleRows: members.map((signals) => ({
              customerId: signals.customer.id,
              parentName: signals.customer.name,
              babyName: signals.customer.babyName,
              babyAgeMonths: signals.customer.babyAgeMonths,
              monthsSincePurchase: signals.monthsSincePurchase,
              fromSize: signals.fromSize,
              toSize: signals.toSize,
              fromSeason: signals.fromSeason,
              toSeason: signals.toSeason,
            })),
          },
          confidence: change.id === 'size-season' ? 0.9 : 0.75,
          severity: change.id === 'size-season' ? 'high' : 'medium',
          audit: [
            auditEntry(
              detectedAt,
              'detected',
              'system',
              `${change.trigger} משפחות מתאימות: ${matched.length}. ההצעה מחכה להחלטה.`,
            ),
          ],
          reviewedBy: null,
          reviewedAt: null,
        },
      ];
    }),
  );
}

/* -------------------------------------------------------------------------- */
/*                          Per-recipient message copy                         */
/* -------------------------------------------------------------------------- */

/** Word joiners keep a size like 50-56 on one line. */
const unbroken = (size: string): string => size.replace('-', '\u2060-\u2060');

/**
 * Resolve a campaign message template against one recipient.
 *
 * Gendered wording is resolved from the baby's gender; babies recorded as
 * `unisex` get neutral phrasing rather than a guess.
 */
export function renderCampaignMessage(
  template: string,
  customer: CustomerProfile,
  now: Date = new Date(),
): string {
  const signals = getLifecycleSignals(customer, now);
  const { babyGender, babyName, babyAgeMonths } = customer;

  const replacements: Record<string, string> = {
    parentName: customer.name.split(' ')[0],
    babyName,
    babyAge: ageText(babyAgeMonths),
    timeSincePurchase: monthsText(Math.floor(signals.monthsSincePurchase)),
    fromSize: unbroken(signals.fromSize ?? signals.toSize),
    toSize: unbroken(signals.toSize),
    fromSeason: signals.fromSeason ?? signals.toSeason,
    toSeason: signals.toSeason,
    seasonMoment: seasonMoment(now),
    ageWord: { girl: 'בת', boy: 'בן', unisex: 'בגיל' }[babyGender],
    forChild: forChild(customer),
    nowAge: nowAge(customer),
    ageMoment: ageMoment(customer),
    seasonCare: seasonCare(customer, now),
    itsNewSize: `${{ girl: 'החדשה שלה', boy: 'החדשה שלו', unisex: 'החדשה' }[babyGender]}, ${unbroken(signals.toSize)}`,
  };

  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
    key in replacements ? replacements[key] : match,
  );
}

/* -------------------------------------------------------------------------- */
/*                    Anomaly stream (secondary, reactive)                     */
/* -------------------------------------------------------------------------- */

/**
 * Weather anomalies, in both directions.
 *
 * A city is compared against its OWN 7-day average, so Jerusalem is not flagged
 * every winter merely for being colder than Eilat. Cold snaps pull warm layers;
 * heatwaves pull sun protection and breathable fabrics.
 */
export function detectWeatherAnomalies(options: {
  weather?: WeatherSnapshot[];
  customers: CustomerProfile[];
  catalog: Product[];
  now?: Date;
}): Campaign[] {
  const { weather = [], customers, catalog, now = new Date() } = options;

  const detectedAt = nowIso(now);
  const campaigns: Campaign[] = [];

  for (const snapshot of weather) {
    const dropC = snapshot.averageTemperatureC - snapshot.temperatureC;
    const riseC = -dropC;

    const isColdSnap =
      dropC >= DETECTION_THRESHOLDS.coldSnapDropC ||
      (snapshot.temperatureC <= DETECTION_THRESHOLDS.coldAbsoluteC && dropC > 0);
    const isHeatwave =
      riseC >= DETECTION_THRESHOLDS.heatwaveRiseC ||
      (snapshot.temperatureC >= DETECTION_THRESHOLDS.hotAbsoluteC && riseC > 0);
    if (!isColdSnap && !isHeatwave) continue;

    const type: CampaignType = isColdSnap ? 'cold_snap' : 'heatwave';
    const deltaC = isColdSnap ? dropC : riseC;

    // Only opted-in customers in the affected city are ever targeted.
    const targets = customers.filter(
      (customer) => customer.city === snapshot.city && customer.marketingOptIn,
    );
    if (targets.length === 0) continue;

    const youngestAge = Math.min(...targets.map((customer) => customer.babyAgeMonths));
    const relevantCategories: readonly string[] = isColdSnap
      ? WARM_CATEGORIES
      : COOL_CATEGORIES;
    const relevantSeasons: ReadonlyArray<Product['season']> = isColdSnap
      ? ['winter', 'transitional']
      : ['summer', 'all_season'];

    const products = catalog
      .filter(
        (product) =>
          product.available &&
          relevantCategories.includes(product.category) &&
          product.season !== null &&
          relevantSeasons.includes(product.season) &&
          product.ageRange !== null &&
          product.ageRange.minMonths <= youngestAge + 6 &&
          product.ageRange.maxMonths > youngestAge,
      )
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, 4);
    if (products.length === 0) continue;

    const roundedDelta = Math.round(deltaC);
    const copy: CampaignCopy = isColdSnap
      ? {
          title: `ירידה חדה בטמפרטורות ב${snapshot.city}`,
          message: `הטמפרטורה ב${snapshot.city} ירדה ל-${Math.round(snapshot.temperatureC)}° – כ-${roundedDelta}° מתחת לממוצע השבועי. אספנו שכבות חימום מתאימות לגיל של התינוק שלכם, כדי שהמעבר לקור יהיה רגוע.`,
          ctaLabel: 'לצפייה בשכבות החימום',
        }
      : {
          title: `גל חום ב${snapshot.city}`,
          message: `הטמפרטורה ב${snapshot.city} טיפסה ל-${Math.round(snapshot.temperatureC)}° – כ-${roundedDelta}° מעל הממוצע השבועי. ריכזנו פריטים נושמים והגנה מהשמש שמתאימים לגיל של התינוק שלכם.`,
          ctaLabel: 'לצפייה בפריטים המאווררים',
        };

    const evidence: CampaignEvidence = {
      city: snapshot.city,
      temperatureC: snapshot.temperatureC,
      averageTemperatureC: snapshot.averageTemperatureC,
      temperatureDropC: Math.round(dropC * 10) / 10,
    };

    const severity: Campaign['severity'] =
      deltaC >= DETECTION_THRESHOLDS.severeColdSnapDropC
        ? 'high'
        : deltaC >= DETECTION_THRESHOLDS.coldSnapDropC
          ? 'medium'
          : 'low';

    campaigns.push({
      id: `camp-${isColdSnap ? 'cold' : 'heat'}-${snapshot.city}-${snapshot.recordedAt.slice(0, 10)}`,
      stream: 'anomaly',
      type,
      segment: {
        label: `${isColdSnap ? 'גל קור' : 'גל חום'} · ${snapshot.city}`,
        triggers: [
          `${Math.round(snapshot.temperatureC)}° כרגע`,
          `${roundedDelta}° ${isColdSnap ? 'מתחת ל' : 'מעל ה'}ממוצע השבועי`,
          `הורים ב${snapshot.city}`,
        ],
      },
      audience: buildAudience({
        stream: 'anomaly',
        type,
        matched: targets,
        now,
        catalog,
        products,
      }),
      previewCustomerId: targets[0]?.id ?? null,
      copy,
      originalCopy: { ...copy },
      wordings: [{ label: 'הנוסח המוצע', message: copy.message }],
      productIds: products.map((product) => product.id),
      targetCustomerIds: targets.map((customer) => customer.id),
      status: 'pending_approval',
      detectedAt,
      triggerReason: isColdSnap
        ? `ירידה של ${roundedDelta}° מתחת לממוצע השבועי ב${snapshot.city} (${Math.round(snapshot.temperatureC)}° מול ממוצע ${Math.round(snapshot.averageTemperatureC)}°).`
        : `עלייה של ${roundedDelta}° מעל הממוצע השבועי ב${snapshot.city} (${Math.round(snapshot.temperatureC)}° מול ממוצע ${Math.round(snapshot.averageTemperatureC)}°).`,
      evidence,
      confidence: Math.min(0.95, 0.5 + deltaC / 20),
      severity,
      audit: [
        auditEntry(
          detectedAt,
          'detected',
          'system',
          `זוהתה אנומליית מזג אוויר ב${snapshot.city}; ההצעה ממתינה לאישור אנושי.`,
        ),
      ],
      reviewedBy: null,
      reviewedAt: null,
    });
  }

  return campaigns.sort((a, b) => a.id.localeCompare(b.id));
}

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 } as const;

const byUrgency = (a: Campaign, b: Campaign): number =>
  SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
  b.confidence - a.confidence ||
  a.id.localeCompare(b.id);

/** Reactive stream only. Empty until a real weather source is passed in. */
export function detectAnomalyCampaigns(options: {
  weather?: WeatherSnapshot[];
  customers: CustomerProfile[];
  catalog: Product[];
  now?: Date;
}): Campaign[] {
  return detectWeatherAnomalies(options).sort(byUrgency);
}

/**
 * The full review queue. Lifecycle campaigns lead: they are the primary business
 * case, and a reactive weather alert should never push them down the page.
 */
export function detectAllCampaigns(options: {
  weather?: WeatherSnapshot[];
  customers: CustomerProfile[];
  catalog: Product[];
  now?: Date;
}): Campaign[] {
  return [
    ...detectLifecycleCampaigns(options).sort(byUrgency),
    ...detectAnomalyCampaigns(options),
  ];
}

/** Split a queue by stream, for the dashboard's two tabs. */
export const filterByStream = (campaigns: Campaign[], stream: CampaignStream): Campaign[] =>
  campaigns.filter((campaign) => campaign.stream === stream);

/* -------------------------------------------------------------------------- */
/*                        Human-in-the-loop review API                         */
/* -------------------------------------------------------------------------- */

/** Everything a reviewer needs to judge a proposal at a glance. */
export interface CampaignReviewSummary {
  campaign: Campaign;
  /** Hebrew, human-readable restatement of the trigger. */
  whyItFired: string;
  /** Number of customers who would receive the message. */
  reach: number;
  /** Products promoted, resolved from the catalog. */
  products: Product[];
  /** True when a reviewer changed the copy the detector proposed. */
  copyWasEdited: boolean;
  /** Blocking reasons that must clear before approval is allowed. */
  blockers: string[];
}

/** True only for campaigns still awaiting a decision. */
export const isPendingApproval = (campaign: Campaign): boolean =>
  campaign.status === 'pending_approval';

export const getPendingCampaigns = (campaigns: Campaign[]): Campaign[] =>
  campaigns.filter(isPendingApproval);

/** Assemble the review packet shown in the marketing manager's queue. */
export function buildReviewSummary(
  campaign: Campaign,
  catalog: Product[],
): CampaignReviewSummary {
  const products = campaign.productIds
    .map((id) => catalog.find((product) => product.id === id))
    .filter((product): product is Product => Boolean(product));

  const blockers: string[] = [];
  if (campaign.targetCustomerIds.length === 0) {
    blockers.push('אין נמענים מאושרים לקמפיין.');
  }
  /*
   * Only anomaly campaigns promote a fixed product list. A lifecycle campaign
   * deliberately carries none: each recipient is sent their own engine-generated
   * basket, so an empty list is correct there and must not block approval.
   */
  if (campaign.stream === 'anomaly' && products.length === 0) {
    blockers.push('לא נמצאו מוצרים זמינים לקמפיין.');
  }
  if (products.some((product) => !product.available)) {
    blockers.push('אחד המוצרים אזל מהמלאי.');
  }
  if (!campaign.copy.title.trim() || !campaign.copy.message.trim()) {
    blockers.push('כותרת או תוכן הודעה חסרים.');
  }

  return {
    campaign,
    whyItFired: campaign.triggerReason,
    reach: campaign.targetCustomerIds.length,
    products,
    copyWasEdited: JSON.stringify(campaign.copy) !== JSON.stringify(campaign.originalCopy),
    blockers,
  };
}

/** Result of any reviewer action: the new campaign, or a refusal with a reason. */
export interface CampaignActionResult {
  campaign: Campaign;
  ok: boolean;
  /** Hebrew explanation, shown to the reviewer when `ok` is false. */
  message: string;
}

const FIELD_LABELS: Record<keyof CampaignCopy, string> = {
  title: 'כותרת',
  message: 'תוכן ההודעה',
  ctaLabel: 'כפתור',
};

/**
 * Edit the customer-facing copy before approving.
 * Only pending campaigns are editable — approved copy is frozen for audit.
 */
export function editCampaignCopy(
  campaign: Campaign,
  changes: Partial<CampaignCopy>,
  reviewer: string,
  now: Date = new Date(),
): CampaignActionResult {
  if (!isPendingApproval(campaign)) {
    return {
      campaign,
      ok: false,
      message: 'ניתן לערוך רק קמפיינים שממתינים לאישור.',
    };
  }

  const copy: CampaignCopy = { ...campaign.copy, ...changes };

  const changedFields = (Object.keys(changes) as Array<keyof CampaignCopy>).filter(
    (field) => changes[field] !== undefined && changes[field] !== campaign.copy[field],
  );
  if (changedFields.length === 0) {
    return { campaign, ok: true, message: 'לא בוצעו שינויים.' };
  }

  return {
    campaign: {
      ...campaign,
      copy,
      audit: [
        ...campaign.audit,
        auditEntry(
          nowIso(now),
          'edited',
          reviewer,
          `עודכנו: ${changedFields.map((field) => FIELD_LABELS[field]).join(', ')}.`,
        ),
      ],
    },
    ok: true,
    message: 'הטיוטה עודכנה. הקמפיין עדיין ממתין לאישור.',
  };
}

/**
 * Explicit human approval. Refuses while any blocker stands, so a reviewer
 * cannot approve a campaign with no audience or an out-of-stock product.
 */
export function approveCampaign(
  campaign: Campaign,
  reviewer: string,
  options: { note?: string; catalog: Product[]; now?: Date },
): CampaignActionResult {
  const { note, catalog, now = new Date() } = options;

  if (!isPendingApproval(campaign)) {
    return {
      campaign,
      ok: false,
      message: `לא ניתן לאשר קמפיין בסטטוס "${campaign.status}".`,
    };
  }
  if (!reviewer.trim()) {
    return { campaign, ok: false, message: 'נדרש מזהה מאשר לצורך תיעוד.' };
  }

  const { blockers } = buildReviewSummary(campaign, catalog);
  if (blockers.length > 0) {
    return {
      campaign,
      ok: false,
      message: `לא ניתן לאשר: ${blockers.join(' ')}`,
    };
  }

  const at = nowIso(now);
  return {
    campaign: {
      ...campaign,
      status: 'approved',
      reviewedBy: reviewer,
      reviewedAt: at,
      audit: [...campaign.audit, auditEntry(at, 'approved', reviewer, note ?? 'אושר לשליחה.')],
    },
    ok: true,
    message: 'אושר. עכשיו אפשר לשלוח.',
  };
}

/** Reject a proposal. A reason is mandatory so the detector can be tuned later. */
export function rejectCampaign(
  campaign: Campaign,
  reviewer: string,
  reason: string,
  now: Date = new Date(),
): CampaignActionResult {
  if (!isPendingApproval(campaign)) {
    return {
      campaign,
      ok: false,
      message: `לא ניתן לדחות קמפיין בסטטוס "${campaign.status}".`,
    };
  }
  if (!reason.trim()) {
    return { campaign, ok: false, message: 'נדרשת סיבת דחייה.' };
  }

  const at = nowIso(now);
  return {
    campaign: {
      ...campaign,
      status: 'rejected',
      reviewedBy: reviewer,
      reviewedAt: at,
      audit: [...campaign.audit, auditEntry(at, 'rejected', reviewer, reason)],
    },
    ok: true,
    message: 'הקמפיין נדחה ולא יישלח.',
  };
}

/**
 * Dispatch gate. Deliberately separate from `approveCampaign`: a campaign can
 * only be sent after a human has already approved it, so an accidental call
 * here cannot skip review.
 */
export function markCampaignSent(
  campaign: Campaign,
  actor: string,
  now: Date = new Date(),
): CampaignActionResult {
  if (campaign.status !== 'approved') {
    return {
      campaign,
      ok: false,
      message: 'ניתן לשלוח רק קמפיין שאושר על ידי גורם אנושי.',
    };
  }

  const at = nowIso(now);
  return {
    campaign: {
      ...campaign,
      status: 'sent',
      audit: [
        ...campaign.audit,
        auditEntry(
          at,
          'sent',
          actor,
          campaign.targetCustomerIds.length === 1
            ? 'סומן כנשלח לנמען אחד.'
            : `סומן כנשלח ל-${campaign.targetCustomerIds.length} נמענים.`,
        ),
      ],
    },
    ok: true,
    message: 'סומן כנשלח. בהדגמה לא יוצאת הודעה בפועל.',
  };
}
