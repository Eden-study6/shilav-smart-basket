/**
 * What changed for this baby since the last purchases: the size and the season.
 * Pure; built from the demo order history and the basket on screen.
 */
import { getUpcomingSeason } from './campaignEngine';
import { getPurchaseHistoryForCustomer } from './demoProfiles';
import { getCurrentSeason } from './engine';
import {
  SEASON_LABELS,
  SIZE_ORDER,
  type CustomerProfile,
  type GeneratedBasket,
  type ProductCategory,
  type PurchaseHistory,
  type Season,
  type SizeCode,
} from './types';

export interface PurchaseGroup {
  date: string;
  /** Hebrew month and year. */
  when: string;
  season: Season;
  items: PurchaseHistory[];
}

export interface Journey {
  headline: string;
  fromSize: SizeCode | null;
  toSize: SizeCode;
  sizeText: string;
  fromSeason: Season | null;
  toSeason: Season;
  seasonText: string;
  /** Newest first. */
  purchases: PurchaseGroup[];
  /** Categories bought only in sizes the baby has outgrown, with the largest one. */
  outgrown: Map<ProductCategory, SizeCode>;
}

const MONTH = new Intl.DateTimeFormat('he-IL', { month: 'long', timeZone: 'UTC' });
const MONTH_YEAR = new Intl.DateTimeFormat('he-IL', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Midday UTC keeps the calendar date the same in every time zone. */
const toDate = (iso: string): Date => new Date(`${iso}T12:00:00Z`);

const WAS: Record<Season, string> = {
  winter: 'היה חורף',
  summer: 'היה קיץ',
  transitional: 'הייתה עונת מעבר',
  all_season: '',
};

const inMonths = (months: number): string =>
  months <= 1 ? 'בעוד כחודש' : months === 2 ? 'בעוד כחודשיים' : `בעוד כ-${months} חודשים`;

export function getJourney(
  customer: CustomerProfile,
  basket: GeneratedBasket,
  now: Date,
): Journey {
  const history = [...getPurchaseHistoryForCustomer(customer.id)].sort((a, b) =>
    b.purchaseDate.localeCompare(a.purchaseDate),
  );
  const name = customer.babyName;
  const toSize = basket.growth.currentSize;
  const toSeason = getCurrentSeason(now);

  const lastClothes = history.find((purchase) => purchase.size !== null);
  const lastSize = lastClothes?.size ?? null;
  const fromSize = lastSize !== toSize ? lastSize : null;
  const boughtIn = lastClothes ? getCurrentSeason(toDate(lastClothes.purchaseDate)) : null;
  const fromSeason = boughtIn !== toSeason ? boughtIn : null;

  let headline = `הסל מתאים למידה ${toSize} ול${SEASON_LABELS[toSeason]}.`;
  if (lastClothes) {
    const month = MONTH.format(toDate(lastClothes.purchaseDate));
    if (fromSize && fromSeason) {
      headline = `כשקניתם בגדים ב${month} ${WAS[fromSeason]}, והמידה הייתה ${fromSize}. עכשיו ${SEASON_LABELS[toSeason]}, והמידה של ${name} כבר ${toSize}. הסל מתאים לשני השינויים.`;
    } else if (fromSize) {
      headline = `כשקניתם בגדים ב${month} המידה הייתה ${fromSize}. עכשיו המידה של ${name} כבר ${toSize}, והסל מתאים לה.`;
    } else if (fromSeason) {
      headline = `כשקניתם בגדים ב${month} ${WAS[fromSeason]}. עכשיו ${SEASON_LABELS[toSeason]}, והסל של ${name} מתאים לעונה.`;
    }
  }

  const { nextSize, monthsToNextSize } = basket.growth;
  const sizeText =
    !nextSize || monthsToNextSize === null
      ? 'זו המידה האחרונה בסולם עד גיל 3.'
      : monthsToNextSize <= 2
        ? `${inMonths(monthsToNextSize)} צפוי מעבר למידה ${nextSize}, אז לא כדאי לקנות יותר מדי מאותה מידה.`
        : `המעבר למידה ${nextSize} צפוי רק ${inMonths(monthsToNextSize)}, כך שיש זמן ליהנות מהבגדים.`;

  const seasonal = basket.items.filter((item) => item.product.season === toSeason).length;
  const upcoming = getUpcomingSeason(now);
  const seasonText = [
    seasonal === 1
      ? `פריט אחד בסל נבחר במיוחד ל${SEASON_LABELS[toSeason]}.`
      : seasonal > 1
        ? `${seasonal} פריטים בסל נבחרו במיוחד ל${SEASON_LABELS[toSeason]}.`
        : `השארנו בסל רק פריטים שמתאימים גם ל${SEASON_LABELS[toSeason]}.`,
    ...(upcoming !== toSeason ? [`העונה הבאה מתקרבת: ${SEASON_LABELS[upcoming]}.`] : []),
  ].join(' ');

  const purchases: PurchaseGroup[] = [];
  for (const purchase of history) {
    const last = purchases.at(-1);
    if (last?.date === purchase.purchaseDate) {
      last.items.push(purchase);
    } else {
      const date = toDate(purchase.purchaseDate);
      purchases.push({
        date: purchase.purchaseDate,
        when: MONTH_YEAR.format(date),
        season: getCurrentSeason(date),
        items: [purchase],
      });
    }
  }

  const largest = new Map<ProductCategory, SizeCode>();
  for (const { category, size } of history) {
    const known = largest.get(category);
    if (size && (!known || SIZE_ORDER.indexOf(size) > SIZE_ORDER.indexOf(known))) {
      largest.set(category, size);
    }
  }
  const outgrown = new Map(
    [...largest].filter(([, size]) => SIZE_ORDER.indexOf(size) < SIZE_ORDER.indexOf(toSize)),
  );

  return {
    headline,
    fromSize,
    toSize,
    sizeText,
    fromSeason,
    toSeason,
    seasonText,
    purchases,
    outgrown,
  };
}
