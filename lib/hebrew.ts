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
  /** Representative tone for a swatch; the photo shows the real one. */
  swatch?: string;
  pattern: RegExp;
}

const color = (name: string, swatch: string, ...forms: string[]): Feature => ({
  name,
  kind: 'color',
  swatch,
  pattern: wordPattern([name, ...forms]),
});
const motif = (name: string, ...forms: string[]): Feature => ({
  name,
  kind: 'motif',
  pattern: wordPattern([name, ...forms]),
});

export const FEATURES: Feature[] = [
  color('ורוד', '#f2a7b8', 'ורודה', 'ורודים', 'ורודות', 'וורוד', 'ורדרד', 'פוקסיה', 'רוז'),
  color('תכלת', '#a9d3ea', 'תכולים'),
  color('כחול', '#31507f', 'כחולה', 'כחולים', 'כחולות', 'נייבי', 'navy'),
  color('לבן', '#ffffff', 'לבנה', 'לבנים', 'לבנות', 'אוף וויט'),
  color('שמנת', '#f6ead2', 'קרם'),
  color('שחור', '#2b2b2b', 'שחורה', 'שחורים', 'שחורות'),
  color('אפור', '#a3a3a3', 'אפורה', 'אפורים', 'אפורות'),
  color('ירוק', '#7f9f78', 'ירוקה', 'ירוקים', 'ירוקות', 'מנטה', 'זית'),
  color('צהוב', '#e6b93f', 'צהובה', 'צהובים', 'צהובות', 'חרדל'),
  color('אדום', '#c0303f', 'אדומה', 'אדומים', 'אדומות', 'בורדו'),
  color('סגול', '#a58ac0', 'סגולה', 'סגולים', 'סגולות', 'לילך'),
  {
    name: 'חום',
    kind: 'color',
    swatch: '#8f6a4e',
    // "חום" is also "heat", as in "חום גוף".
    pattern: new RegExp(
      `${wordPattern(['חום', 'חומה', 'חומים', 'חומות', 'מוקה', 'קפה', 'קאמל', 'קרמל', 'שוקו']).source}(?! גופ| הגופ)`,
      'g',
    ),
  },
  color('בז', '#d8c7ae', 'אבן'),
  color('כתום', '#ee9a63', 'כתומה', 'כתומים', 'אפרסק'),
  color('טורקיז', '#4fb5b0', 'אקווה'),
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

const COLORS = FEATURES.filter((feature) => feature.kind === 'color');

export const swatchOf = (name: string): string | undefined =>
  COLORS.find((feature) => feature.name === name)?.swatch;

/** The first colour a text names, which is how the store describes its items. */
export function mainColor(text: string): string | null {
  const normalized = normalizeHebrew(text);
  let found: { name: string; at: number } | null = null;
  for (const { name, pattern } of COLORS) {
    const at = normalized.search(pattern);
    if (at >= 0 && (!found || at < found.at)) found = { name, at };
  }
  return found?.name ?? null;
}

/** "מכנסי וופל בגוון נייבי" → "מכנסי וופל"; `null` when no colour is named. */
export function withoutColor(name: string): string | null {
  const normalized = normalizeHebrew(name);
  const stripped = COLORS.reduce((text, { pattern }) => text.replace(pattern, ' '), normalized);
  if (stripped === normalized) return null;
  return stripped
    .replace(/(?<![א-ת])(?:בגוונ|בגווני|בצבע|בצבעי|בהיר|כהה|עתיק|מעושנ|ו)(?![א-ת])/g, ' ')
    .replace(/[^a-z0-9א-ת ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
