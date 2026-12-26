/**
 * What changed for this baby since the last purchases: the size and the season.
 * Pure; built from the demo order history and the basket on screen.
 */
import { getPurchaseHistoryForCustomer } from './demoProfiles';
import { getCurrentSeason } from './engine';
import { seasonName } from './season';
import { forChild, nowAge, rightSize, seasonCare } from './story';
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
  /** The page's opening, in two breaths. */
  title: [string, string];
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
  // The parent's pick when there is one, so the top of the page matches the basket.
  const toSize = basket.targetSize;
  const isPicked = toSize !== basket.growth.currentSize;

  const lastClothes = history.find((purchase) => purchase.size !== null);
  const lastSize = lastClothes?.size ?? null;
  const fromSize =
    lastSize && SIZE_ORDER.indexOf(lastSize) < SIZE_ORDER.indexOf(toSize) ? lastSize : null;
  const boughtIn = history[0] ? toDate(history[0].purchaseDate) : null;
  const toSeason = seasonName(now);
  const isNewSeason = boughtIn !== null && seasonName(boughtIn) !== toSeason;
  const fromSeason = isNewSeason ? seasonName(boughtIn) : null;

  // The same conversation the message opened, so the page keeps what it promised.
  const age = nowAge(customer);
  const memory = fromSize
    ? `רק ב${seasonName(boughtIn ?? now)} הבגדים היו קטנים יותר, והנה ${age}.`
    : `והנה ${age}.`;
  const headline = isPicked
    ? `והנה ${age}. התאמנו ${forChild(customer)} את הסל ל${toSeason} למידה ${toSize}, כמו שבחרתם.`
    : `${memory} בחרנו ${forChild(customer)} סל ל${toSeason}, ${seasonCare(customer, now)}.${fromSize ? ` ${rightSize(customer)}` : ''}`;

  const { nextSize, monthsToNextSize } = basket.growth;
  const sizeText =
    !nextSize || monthsToNextSize === null
      ? `${name} כבר במידה הכי גדולה אצלנו בסל.`
      : monthsToNextSize <= 2
        ? `${inMonths(monthsToNextSize)} כבר יגיע תורה של מידה ${nextSize}.`
        : `הבגדים במידה הזאת ילוו אתכם עוד כ-${monthsToNextSize} חודשים, עד מידה ${nextSize}.`;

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

  const grew = { girl: `${name} גדלה.`, boy: `${name} גדל.`, unisex: `${name} כבר בשלב חדש.` };

  return {
    title: [grew[customer.babyGender], 'דאגנו לך למה שצריך עכשיו.'],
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
