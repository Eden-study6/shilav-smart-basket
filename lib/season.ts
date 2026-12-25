/** Season names as people say them; the engine's `Season` lumps spring and autumn. */
const NAMES = [
  'חורף',
  'חורף',
  'חורף',
  'אביב',
  'אביב',
  'קיץ',
  'קיץ',
  'קיץ',
  'קיץ',
  'סתיו',
  'סתיו',
  'חורף',
]; // January first
/** Month each season starts in, 0-based. */
const STARTS: Record<string, number> = { חורף: 11, אביב: 3, קיץ: 5, סתיו: 9 };
/** For how long a season still counts as beginning. */
const FRESH_DAYS = 45;
const MS_PER_DAY = 86_400_000;

export const seasonName = (date: Date): string => NAMES[date.getMonth()];

/** "עם הכניסה לחורף" while the season is young, "לחורף הזה" later on. */
export function seasonMoment(now: Date): string {
  const name = seasonName(now);
  const start = new Date(now.getFullYear(), STARTS[name], 1);
  if (start > now) start.setFullYear(start.getFullYear() - 1);
  const isFresh = (now.getTime() - start.getTime()) / MS_PER_DAY <= FRESH_DAYS;
  return isFresh ? `עם הכניסה ל${name}` : `ל${name} הזה`;
}

/** "חודש", "חודשיים", "4 חודשים". */
export const monthsText = (months: number): string =>
  months <= 1 ? 'חודש' : months === 2 ? 'חודשיים' : `${months} חודשים`;

/** An age the way parents say it: months at first, then half years. */
export function ageText(months: number): string {
  if (months >= 36) return `${Math.floor(months / 12)}`;
  if (months >= 30) return 'שנתיים וחצי';
  if (months >= 24) return 'שנתיים';
  return { 12: 'שנה', 18: 'שנה וחצי' }[months] ?? monthsText(months);
}
