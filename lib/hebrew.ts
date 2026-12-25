/** Small Hebrew text helpers shared by the catalog and the basket chat. Pure. */

const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/**
 * Lower-case, drop vowel points and quote marks, and fold final letters, so one
 * stem covers every inflection ("ארוך", "ארוכים").
 */
export const normalizeHebrew = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\u0591-\u05c7]/g, '')
    .replace(/['"`׳״’‘“”]/g, '')
    .replace(/[ךםןףץ]/g, (letter) => FINALS[letter])
    .replace(/\s+/g, ' ')
    .trim();

/** Attached one-letter words: and, the, to, in, from, that, as. */
const PREFIX = '[והלבמשכ]{0,3}';
const LETTER = '[a-z0-9א-ת]';

/** Matches words that begin with the stem, allowing attached prefixes. */
export const stemPattern = (stem: string): RegExp =>
  new RegExp(`(?<!${LETTER})${PREFIX}${normalizeHebrew(stem)}${LETTER}*`, 'g');

/** Matches exactly these word forms, allowing attached prefixes. */
export const wordPattern = (forms: string[]): RegExp =>
  new RegExp(
    `(?<!${LETTER})${PREFIX}(?:${forms.map(normalizeHebrew).join('|')})(?!${LETTER})`,
    'g',
  );

interface Feature {
  /** Shown back to the parent, e.g. "ורוד". */
  name: string;
  kind: 'color' | 'motif';
  pattern: RegExp;
}

const color = (name: string, ...forms: string[]): Feature => ({
  name,
  kind: 'color',
  pattern: wordPattern([name, ...forms]),
});
const motif = (name: string, ...forms: string[]): Feature => ({
  name,
  kind: 'motif',
  pattern: wordPattern([name, ...forms]),
});

export const FEATURES: Feature[] = [
  color('ורוד', 'ורודה', 'ורודים', 'ורודות', 'וורוד', 'ורדרד', 'פוקסיה', 'רוז'),
  color('תכלת', 'תכולים'),
  color('כחול', 'כחולה', 'כחולים', 'כחולות', 'נייבי', 'navy'),
  color('לבן', 'לבנה', 'לבנים', 'לבנות', 'אוף וויט'),
  color('שמנת', 'קרם'),
  color('שחור', 'שחורה', 'שחורים', 'שחורות'),
  color('אפור', 'אפורה', 'אפורים', 'אפורות'),
  color('ירוק', 'ירוקה', 'ירוקים', 'ירוקות', 'מנטה', 'זית'),
  color('צהוב', 'צהובה', 'צהובים', 'צהובות', 'חרדל'),
  color('אדום', 'אדומה', 'אדומים', 'אדומות', 'בורדו'),
  color('סגול', 'סגולה', 'סגולים', 'סגולות', 'לילך'),
  {
    name: 'חום',
    kind: 'color',
    // "חום" is also "heat", as in "חום גוף".
    pattern: new RegExp(
      `${wordPattern(['חום', 'חומה', 'חומים', 'חומות', 'מוקה', 'קפה', 'קאמל', 'קרמל', 'שוקו']).source}(?! גופ| הגופ)`,
      'g',
    ),
  },
  color('בז', 'אבן'),
  color('כתום', 'כתומה', 'כתומים', 'אפרסק'),
  color('טורקיז', 'אקווה'),
  motif('דובי', 'דוב', 'דובים', 'דובונים', 'דובון'),
  motif('ארנב', 'ארנבים', 'ארנבון'),
  motif('דינוזאור', 'דינוזאורים', 'דינו'),
  motif('כלב', 'כלבלב', 'כלבים', 'כלבלבים'),
  motif('סנאי', 'סנאים'),
  motif('פרחים', 'פרחוני', 'פרח', 'פרחונית'),
  motif('פסים'),
  motif('לבבות', 'לב'),
  motif('משבצות', 'משובץ'),
  motif('כלי רכב', 'רכבים', 'רכבי עבודה', 'טרקטור', 'טרקטורים', 'מכוניות'),
  motif('מיקי', 'מיקי מאוס'),
  motif('מיני', 'מיני מאוס'),
  motif('פו הדב', 'פו'),
  motif('סטיץ'),
  motif('סנופי'),
  motif('הלו קיטי'),
  motif('במבי'),
];

/** Every known colour and motif named in a text. */
export function featuresIn(text: string): string[] {
  const normalized = normalizeHebrew(text);
  return FEATURES.filter(({ pattern }) => normalized.search(pattern) >= 0).map(
    ({ name }) => name,
  );
}
