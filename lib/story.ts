/**
 * The warm sentences shared by the WhatsApp message and the top of the basket page,
 * so a parent who taps the message lands in the same conversation.
 */
import { ageText, seasonName } from './season';
import type { CustomerProfile } from './types';

type Child = Pick<CustomerProfile, 'babyName' | 'babyGender' | 'babyAgeMonths'>;

/** "לו", "לה", or the name when the profile gives no gender. */
export const forChild = ({ babyGender, babyName }: Child): string =>
  ({ girl: 'לה', boy: 'לו', unisex: `ל${babyName}` })[babyGender];

/** "הוא כבר בן 5 חודשים". */
export function nowAge({ babyGender, babyName, babyAgeMonths }: Child): string {
  const start = { girl: 'היא כבר בת', boy: 'הוא כבר בן', unisex: `${babyName} כבר בגיל` };
  return `${start[babyGender]} ${ageText(babyAgeMonths)}`;
}

/*
 * A small moment every parent of that age knows. Never a milestone: "first steps" or
 * "already sitting" can hurt a family whose child takes a little longer.
 */
const MOMENTS: Array<[untilMonths: number, text: string]> = [
  [3, 'זה גיל של חיבוקים ארוכים ושל ריח שלא רוצים לשכוח.'],
  [6, 'זה גיל של חיוכים שממיסים את כל העייפות.'],
  [9, 'זה גיל של עיניים סקרניות ושל צחוק שמדביק את כל הבית.'],
  [12, 'זה גיל של סקרנות בלי סוף ושל חיבוק בכל כמה דקות.'],
  [18, 'זה גיל של הרפתקאות קטנות ושל חיבוק גדול באמצע.'],
  [24, 'זה גיל של ״אני לבד!״ ורגע אחר כך חיבוק.'],
];
const LATER = 'זה גיל של מיליון שאלות ושל חיבוק לפני השינה.';

export const ageMoment = ({ babyAgeMonths }: Child): string =>
  MOMENTS.find(([until]) => babyAgeMonths < until)?.[1] ?? LATER;

/** What we wish for the child this season. */
export function seasonCare(child: Child, now: Date): string {
  const feeling =
    { חורף: 'חם ונעים גם כשקר בחוץ', קיץ: 'קליל ונעים גם כשחם בחוץ' }[seasonName(now)] ??
    'נעים בכל מזג אוויר';
  // The name was just said, so a child without a pronoun is not named twice in a row.
  return child.babyGender === 'unisex'
    ? `שיהיה ${feeling}`
    : `שיהיה ${forChild(child)} ${feeling}`;
}

/** Closes the page headline when the child moved up a size. */
export const rightSize = ({ babyGender }: Child): string =>
  ({
    girl: 'בול במידה שהיא הגיעה אליה.',
    boy: 'בול במידה שהוא הגיע אליה.',
    unisex: 'בול במידה החדשה.',
  })[babyGender];
