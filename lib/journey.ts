/**
 * What changed for this baby since the last purchases: the size and the season.
 * Pure; built from the demo order history and the basket on screen.
 */
import { monthsBetween } from './campaignEngine';
import { getPurchaseHistoryForCustomer } from './demoProfiles';
import { getCurrentSeason } from './engine';
import { monthsText, seasonName } from './season';
import {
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
  /** Season names; `null` when the last purchase was in the same season. */
  fromSeason: string | null;
  toSeason: string;
  fromSeasonKey: Season | null;
  toSeasonKey: Season;
  /** Newest first. */
  purchases: PurchaseGroup[];
  /** Categories bought only in sizes the baby has outgrown, with the largest one. */
  outgrown: Map<ProductCategory, SizeCode>;
}

const MONTH_YEAR = new Intl.DateTimeFormat('he-IL', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Midday UTC keeps the calendar date the same in every time zone. */
const toDate = (iso: string): Date => new Date(`${iso}T12:00:00Z`);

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

  const lastClothes = history.find((purchase) => purchase.size !== null);
  const lastSize = lastClothes?.size ?? null;
  const fromSize =
    lastSize && SIZE_ORDER.indexOf(lastSize) < SIZE_ORDER.indexOf(toSize) ? lastSize : null;
  const boughtIn = history[0] ? toDate(history[0].purchaseDate) : null;
  const toSeason = seasonName(now);
  const isNewSeason = boughtIn !== null && seasonName(boughtIn) !== toSeason;
  const fromSeason = isNewSeason ? seasonName(boughtIn) : null;

  // The same story the message told, so the page keeps what it promised.
  const since = boughtIn
    ? `עברו ${monthsText(Math.floor(monthsBetween(boughtIn, now)))} מהקנייה האחרונה. `
    : '';
  const headline =
    fromSize && fromSeason
      ? `${since}${name} כנראה כבר במידה ${toSize}, והסל מותאם למידה ול${toSeason}.`
      : fromSize
        ? `${since}${name} כנראה כבר במידה ${toSize}, והסל מותאם לה.`
        : fromSeason
          ? `${since}עכשיו ${toSeason}, והסל של ${name} מותאם לעונה.`
          : `הסל מותאם למידה ${toSize} ול${toSeason}.`;

  const { nextSize, monthsToNextSize } = basket.growth;
  const sizeText =
    !nextSize || monthsToNextSize === null
      ? 'זו המידה האחרונה בסולם.'
      : monthsToNextSize <= 2
        ? `${inMonths(monthsToNextSize)} צפוי מעבר למידה ${nextSize}. זה הזמן להתחיל להצטייד גם בה.`
        : `הבגדים במידה הזאת ישמשו עוד כ-${monthsToNextSize} חודשים, עד המעבר למידה ${nextSize}.`;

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
    fromSeasonKey: isNewSeason ? getCurrentSeason(boughtIn) : null,
    toSeasonKey: getCurrentSeason(now),
    purchases,
    outgrown,
  };
}
