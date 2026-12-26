/**
 * The basket chat: turns a short Hebrew request into changes on the basket.
 *
 * Rule-based on purpose, so it is free, instant and never invents a product:
 * everything it adds comes from the live catalog and is in stock. Pure — the
 * caller owns the state and passes it back in.
 */
import {
  ESSENTIALS,
  chooseVariant,
  fitsAgeWindow,
  fitsGender,
  getSizeBand,
  isSameModel,
  itemPrice,
  lineId,
  seasonFit,
  updateBasketSizes,
  withRecalculatedTotals,
} from './engine';
import { FEATURES, featuresIn, normalizeHebrew, stemPattern, wordPattern } from './hebrew';
import { SHILAV_ORIGIN, variantForSize } from './shilavCatalog';
import {
  CATEGORY_LABELS,
  SEASON_LABELS,
  SIZE_ORDER,
  type BasketItem,
  type Gender,
  type GeneratedBasket,
  type Product,
  type ProductCategory,
  type ProductVariant,
  type SizeCode,
} from './types';
import { formatPrice } from './utils';

/* -------------------------------- Vocabulary ------------------------------- */

interface Topic {
  /** Plural noun used in replies. */
  label: string;
  stems: string[];
  categories: ProductCategory[];
  /** Product name must contain one of these; omitted when the category is enough. */
  name?: string[];
}

/** Specific terms come first: the earliest match at a position wins. */
const TOPICS: Topic[] = [
  {
    label: 'חיתולי בד',
    stems: [
      'חיתולי בד',
      'חיתול בד',
      'חיתולי טטרה',
      'חיתולי טטרא',
      'חיתולי במבוק',
      'טטרה',
      'טטרא',
    ],
    categories: ['bedding'],
  },
  {
    label: 'חיתולים',
    stems: ['חיתול', 'טיטול', 'האגיס', 'בייביסיטר'],
    categories: ['diapers'],
  },
  { label: 'מגבונים', stems: ['מגבונ'], categories: ['wipes'] },
  {
    label: 'בגדי גוף',
    stems: ['בגד גוף', 'בגדי גוף', 'בגדי הגוף', 'אוברבודי'],
    categories: ['bodysuit'],
  },
  {
    label: 'שקי שינה',
    stems: ['שק שינה', 'שקי שינה', 'שק השינה', 'שקש'],
    categories: ['sleep_sack'],
  },
  { label: 'סרבלים חמים', stems: ['חרמונית'], categories: ['outerwear'], name: ['חרמונית'] },
  { label: 'אוברולים', stems: ['אוברול', 'סרבל', "פיג'מ"], categories: ['footie'] },
  {
    label: 'טייצים',
    stems: ['טייצ', 'לגינגס'],
    categories: ['crawling_pants'],
    name: ['טייצ'],
  },
  {
    label: 'מכנסי טרנינג',
    stems: ['טרנינג'],
    categories: ['crawling_pants'],
    name: ['טרנינג', 'פוטר'],
  },
  { label: "מכנסי ג'ינס", stems: ["ג'ינס"], categories: ['crawling_pants'], name: ["ג'ינס"] },
  { label: 'מכנסיים', stems: ['מכנס', 'רגליות'], categories: ['crawling_pants'] },
  { label: 'סינרים', stems: ['סינר'], categories: ['feeding_set'], name: ['סינר'] },
  { label: 'כוסות', stems: ['כוס'], categories: ['feeding_set'], name: ['כוס'] },
  {
    label: 'כפיות',
    stems: ['כפית', 'כפיות', 'סכומ', 'מזלג'],
    categories: ['feeding_set'],
    name: ['כפית', 'כפיות', 'סכו'],
  },
  {
    label: 'צלחות וקערות',
    stems: ['צלחת', 'צלחות', 'קערה', 'קערות', 'קערית'],
    categories: ['feeding_set'],
    name: ['צלח', 'קער'],
  },
  {
    label: 'כלי אוכל',
    stems: ['כלי אוכל', 'כלי האוכל', 'האכלה', 'ערכת אוכל', 'טעימות'],
    categories: ['feeding_set'],
  },
  {
    label: 'סוודרים וקרדיגנים',
    stems: ['סוודר', 'קרדיגן', 'סריג'],
    categories: ['outerwear'],
    name: ['סוודר', 'קרדיגן', 'סריג'],
  },
  {
    label: 'מעילים וז׳קטים',
    stems: ['מעיל', "ז'קט", "ג'קט", 'הלבשה עליונה', 'שכבה עליונה'],
    categories: ['outerwear'],
    name: ['מעיל', "ז'קט", "ג'קט", 'חרמונית'],
  },
  { label: 'כובעים', stems: ['כובע'], categories: ['hat_accessories'] },
  { label: 'גרביים', stems: ['גרב'], categories: ['socks_shoes'], name: ['גרב'] },
  {
    label: 'סנדלים',
    stems: ['סנדל'],
    categories: ['first_walk', 'socks_shoes'],
    name: ['סנדל'],
  },
  {
    label: 'נעליים',
    stems: ['נעל', 'סניקרס'],
    categories: ['first_walk', 'socks_shoes'],
    name: ['נעל', 'סניקרס', 'סנדל', 'מגפ'],
  },
  { label: 'חלוקים', stems: ['חלוק'], categories: ['bath_care'], name: ['חלוק'] },
  { label: 'מגבות', stems: ['מגבת', 'מגבות', 'רחצה', 'אמבט'], categories: ['bath_care'] },
  { label: 'צעצועים', stems: ['צעצוע', 'משחק'], categories: ['toys_development'] },
  {
    label: 'קוביות',
    stems: ['קוביות', 'קוביה', 'קובייה'],
    categories: ['toys_development'],
    name: ['קובי'],
  },
  { label: 'נשכנים', stems: ['נשכנ'], categories: ['toys_development'], name: ['נשכנ'] },
  { label: 'רעשנים', stems: ['רעשנ'], categories: ['toys_development'], name: ['רעשנ'] },
  {
    label: 'בובות',
    stems: ['בובה', 'בובות', 'בובת'],
    categories: ['toys_development'],
    name: ['בוב'],
  },
];

/** Common asks the basket's collections do not hold; never answered with a guess. */
const OUTSIDE_TOPICS = [
  'עגלה',
  'עגלות',
  'טיולון',
  'סלקל',
  'כיסא',
  'כסא',
  'מיטה',
  'מיטת',
  'מזרון',
  'שידה',
  'מוצץ',
  'מוצצים',
  'בקבוק',
  'בקבוקים',
  'שמיכה',
  'שמיכות',
  'מצעים',
  'סדין',
  'מנשא',
  'טרמפולינה',
  'משאבה',
  'מוניטור',
  'חולצה',
  'חולצות',
  'שמלה',
  'שמלות',
  'תחתונים',
  'שמפו',
  'לול',
  'תיק',
];

/** Shilav sells no baby food; the closest thing it has is what to eat with. */
const FOOD = [
  'אוכל',
  'לאכול',
  'מזון',
  'תמל',
  'מטרנה',
  'סימילאק',
  'נוטרילון',
  'מחית',
  'דייסה',
  'גרבר',
  'חטיף',
  'חטיפים',
];
const FEEDING_TOPIC = TOPICS.find((topic) => topic.label === 'כלי אוכל') ?? null;

const words = (...forms: string[]) => wordPattern(forms);
const stems = (...list: string[]) =>
  new RegExp(list.map((stem) => stemPattern(stem).source).join('|'), 'g');

const REMOVE = new RegExp(
  `${stems('תוריד', 'להוריד', 'הורד', 'תסיר', 'להסיר', 'הסר', 'תמחק', 'למחוק', 'תוציא', 'להוציא', 'מיותר').source}|${words('בלי').source}|כבר יש|יש (?:לי|לנו) (?:כבר|מספיק)|לא (?:רוצ|צריכ|מעוניינ|מתאימ|אוהב|אהבתי|נחוצ)`,
  'g',
);
const SWAP = stems('תחליפ', 'להחליפ', 'החליפ', 'החלפה', 'תחלפ', 'לשנות');
const PREFER = stems('מעדיפ', 'עדיפ', 'להעדיפ');
const SHOW = new RegExp(
  `${stems('תרא', 'הראה', 'להראות', 'לראות', 'תציג', 'להציג', 'תציע', 'להציע', 'המלצ', 'תמליצ').source}|${words('איזה', 'אילו', 'אפשרויות').source}|יש לכמ|^יש |^מה עמ `,
  'g',
);
const ADD = new RegExp(
  `${stems('תוסיפ', 'להוסיפ', 'הוסיפ', 'תביא', 'להביא', 'תשימ', 'לשימ', 'לקנות', 'חסר', 'תמצא', 'למצוא', 'תחפש', 'מחפש').source}|${words('עוד', 'רוצה', 'רוצים', 'צריך', 'צריכה', 'צריכים', 'אשמח', 'גם').source}`,
  'g',
);
const SAME = words('אותו', 'אותה', 'אותם', 'אותן', 'כזה', 'כזאת', 'כזו', 'כאלה', 'מזה');
const COLOR_WORD = words('צבע', 'צבעים', 'גוון');
const SOMETHING = words('משהו');
const OTHER = words('אחר', 'אחרת', 'אחרים', 'אחרות', 'שונה');
const CHEAP = stems('זול');
const PACK = stems('מארז', 'חבילה', 'חבילת');

const NUMBERS: Array<[RegExp, number]> = [
  [words('אחד', 'אחת'), 1],
  [words('שני', 'שתי', 'שניים', 'שתיים', 'שנים'), 2],
  [words('שלוש', 'שלושה', 'שלשה', 'כמה'), 3],
  [words('ארבע', 'ארבעה'), 4],
  [words('חמש', 'חמישה', 'חמשה'), 5],
  [words('שש', 'שישה', 'ששה'), 6],
];
const MAX_QUANTITY = 6;

type Trait = 'short' | 'long' | 'summer' | 'winter' | 'cotton';
const TRAITS: Array<{ trait: Trait; label: string; pattern: RegExp }> = [
  { trait: 'short', label: 'קצרים', pattern: stems('קצר') },
  { trait: 'long', label: 'ארוכים', pattern: stems('ארוכ') },
  { trait: 'summer', label: 'לקיץ', pattern: stems('קיצ') },
  { trait: 'winter', label: 'לחורף', pattern: stems('חורפ', 'חמימ', 'מחממ') },
  { trait: 'cotton', label: 'מכותנה', pattern: stems('כותנה') },
];

function hasTrait(product: Product, trait: Trait): boolean {
  if (trait === 'short' || trait === 'long') return product.garmentLength === trait;
  if (trait === 'cotton') return product.materials.includes('כותנה');
  return product.season === trait;
}

/* ---------------------------------- Parsing -------------------------------- */

type Action = 'add' | 'remove' | 'swap' | 'prefer' | 'show';

/** A body size on our ladder, or a size exactly as the store names it. */
type RequestedSize = { code: SizeCode } | { name: string };

interface Request {
  /** `null` when the sentence did not say; the caller decides from context. */
  action: Action | null;
  topic: Topic | null;
  quantity: number | null;
  traits: Trait[];
  features: string[];
  maxPrice: number | null;
  size: RequestedSize | null;
  isCheap: boolean;
  isSame: boolean;
  isOther: boolean;
  /** "תחליפי צבע": another colour, without saying which. */
  isRecolor: boolean;
  wantsPack: boolean;
  text: string;
}

const test = (pattern: RegExp, text: string): boolean => text.search(pattern) >= 0;

interface Mention {
  topic: Topic;
  start: number;
  end: number;
}

const TOPIC_PATTERNS = TOPICS.flatMap((topic) =>
  topic.stems.map((stem) => ({ topic, pattern: stemPattern(stem) })),
);

function findMentions(text: string): Mention[] {
  const found: Mention[] = [];
  for (const { topic, pattern } of TOPIC_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      // Topics are ordered from specific to general, so the first claim holds.
      if (!found.some((other) => start < other.end && end > other.start)) {
        found.push({ topic, start, end });
      }
    }
  }
  const sorted = found.sort((a, b) => a.start - b.start);
  // "מכנסי טרנינג", "מכנסי ג'ינס": adjacent words of one category are one item.
  return sorted.filter((mention, index) => {
    const next = sorted[index + 1];
    const isGeneralBeforeSpecific =
      next &&
      !mention.topic.name &&
      next.topic.name &&
      next.start - mention.end <= 1 &&
      next.topic.categories.some((category) => mention.topic.categories.includes(category));
    return !isGeneralBeforeSpecific;
  });
}

/** One piece per item asked for: "שני מכנסיים ומעיל" becomes two. */
function splitByItem(clause: string): string[] {
  const mentions = findMentions(clause);
  if (mentions.length < 2) return [clause];
  const cuts = [0];
  for (let index = 1; index < mentions.length; index += 1) {
    const from = mentions[index - 1].end;
    const between = clause.slice(from, mentions[index].start);
    const joiner = between.lastIndexOf(' ו');
    cuts.push(joiner >= 0 ? from + joiner + 1 : mentions[index].start);
  }
  return cuts.map((cut, index) => clause.slice(cut, cuts[index + 1]).trim()).filter(Boolean);
}

function parseSize(text: string): { size: RequestedSize | null; rest: string } {
  const match = text.match(
    /[והלבמשכ]{0,3}מידה\s*(?:של\s*)?(\d+\s*-\s*\d+|\d+\+?|x{0,2}snb|nb)\s*([my])?/,
  );
  if (!match) return { size: null, rest: text };
  const value = match[1].replace(/\s/g, '');
  const code = SIZE_ORDER.find((entry) => entry.toLowerCase() === value);
  const isRange = value.includes('-');
  const size: RequestedSize =
    code && !match[2] ? { code } : { name: `${value}${match[2] ?? (isRange ? 'm' : '')}` };
  return { size, rest: text.replace(match[0], ' ') };
}

function parsePrice(text: string): { maxPrice: number | null; rest: string } {
  const match = text.match(
    /(?:עד|מתחת ל|פחות מ|מקסימומ)\s*-?\s*(\d+)\s*(?:שקל\S*|שח|₪)?|(\d+)\s*(?:שקל\S*|שח|₪)/,
  );
  return match
    ? { maxPrice: Number(match[1] ?? match[2]), rest: text.replace(match[0], ' ') }
    : { maxPrice: null, rest: text };
}

function parseQuantity(text: string, topic: Topic | null): number | null {
  // "זוג מכנסיים" is one garment; "זוג אוברולים" is two.
  const isPairWord =
    topic !== null &&
    topic.categories.some((category) =>
      ['crawling_pants', 'socks_shoes', 'first_walk'].includes(category),
    );
  const digit = text.match(/(?<![\d-])(\d{1,2})(?![\d-])/);
  if (digit) return Number(digit[1]);
  const named = NUMBERS.find(([pattern]) => test(pattern, text));
  if (named) return named[1];
  if (test(words('זוג'), text)) return isPairWord ? 1 : 2;
  return null;
}

function parseRequest(piece: string): Request {
  const { size, rest: withoutSize } = parseSize(piece);
  const { maxPrice, rest } = parsePrice(withoutSize);
  const topic = findMentions(rest)[0]?.topic ?? null;
  const isRemoval = test(REMOVE, rest);
  const features = featuresIn(rest);
  const isRecolor =
    test(COLOR_WORD, rest) &&
    !features.some((name) => FEATURES.some((f) => f.name === name && f.kind === 'color'));
  const action: Action | null = test(SWAP, rest)
    ? 'swap'
    : isRemoval
      ? 'remove'
      : test(PREFER, rest)
        ? 'prefer'
        : test(SHOW, rest)
          ? 'show'
          : test(ADD, rest)
            ? 'add'
            : isRecolor
              ? 'swap'
              : null;
  return {
    action,
    topic,
    quantity: parseQuantity(rest, topic),
    traits: TRAITS.filter(({ pattern }) => test(pattern, rest)).map(({ trait }) => trait),
    features,
    maxPrice,
    size,
    isCheap: test(CHEAP, rest),
    isSame: test(SAME, rest),
    isOther: test(OTHER, rest),
    isRecolor,
    wantsPack: test(PACK, rest),
    text: piece,
  };
}

/** Split a message into requests, carrying the action across a list of items. */
function parseMessage(message: string): Request[] {
  const pieces = normalizeHebrew(message)
    .split(/[,.;!?\n]+| אבל | אלא | וגמ | ואז /)
    .map((clause) => clause.trim())
    .filter(Boolean)
    .flatMap((clause) => {
      // "ארוכים במקום הקצרים": what comes before is wanted, what comes after is not.
      const [wanted, unwanted] = clause.split(/ במקומ /);
      if (!unwanted || !wanted) return splitByItem(clause);
      const [mention] = findMentions(wanted);
      const isNamed = !mention || findMentions(unwanted).length > 0;
      const item = isNamed ? '' : `${wanted.slice(mention.start, mention.end)} `;
      return [`בלי ${item}${unwanted}`, `מעדיפ ${wanted}`];
    });

  let last: Request | null = null;
  return pieces.map((piece) => {
    const request = parseRequest(piece);
    if (last && request.action === null) request.action = last.action;
    // "לא רוצה מכנסיים קצרים, מעדיפה ארוכים": the item is only named once.
    if (last && !request.topic && request.action !== null) request.topic = last.topic;
    last = request;
    return request;
  });
}

/* ---------------------------------- Search --------------------------------- */

export interface ChatProduct {
  product: Product;
  variant: ProductVariant | null;
  /** Already in the basket, or offered for the parent to add. */
  state: 'added' | 'option';
}

interface Context {
  basket: GeneratedBasket;
  catalog: Product[];
  gender: Gender;
}

const matchesTopic = (product: Product, topic: Topic): boolean =>
  topic.categories.includes(product.category) &&
  (!topic.name ||
    topic.name.some((part) => normalizeHebrew(product.name).includes(normalizeHebrew(part))));

function variantFor(
  product: Product,
  size: RequestedSize | null,
  target: SizeCode,
): { orderable: boolean; variant: ProductVariant | null } {
  if (!size) return chooseVariant(product, target);
  if (product.category === 'diapers') {
    const isMatch = 'name' in size && size.name === product.diaperSize;
    return isMatch ? chooseVariant(product, target) : { orderable: false, variant: null };
  }
  if ('code' in size) {
    const variant = variantForSize(product, size.code);
    return { orderable: variant !== null, variant };
  }
  const variant =
    product.variants.find(
      (entry) => entry.available && entry.size?.toLowerCase() === size.name.toLowerCase(),
    ) ?? null;
  return { orderable: variant !== null, variant };
}

type Relax = 'price' | 'features' | 'traits';

function search(
  request: Request,
  topic: Topic | null,
  context: Context,
  exclude: ReadonlySet<string>,
  relax: Relax[] = [],
): Product[] {
  const { basket, catalog, gender } = context;
  const traits = relax.includes('traits') ? [] : request.traits;
  const features = relax.includes('features') ? [] : request.features;
  const maxPrice = relax.includes('price') ? null : request.maxPrice;
  const isSeasonAsked = traits.some((trait) => trait !== 'cotton' && trait !== 'long');
  const priceOf = (product: Product) =>
    variantFor(product, request.size, basket.targetSize).variant?.price ?? product.price;

  return catalog
    .filter(
      (product) =>
        (topic ? matchesTopic(product, topic) : features.length > 0) &&
        product.available &&
        !exclude.has(product.id) &&
        variantFor(product, request.size, basket.targetSize).orderable &&
        // A size named by the parent overrides the baby's age, except for toys.
        ((request.size !== null && product.category !== 'toys_development') ||
          fitsAgeWindow(product, basket.babyAgeMonths)) &&
        // A colour or print the parent asked for by name is theirs to choose.
        (features.length > 0 || fitsGender(product, gender)) &&
        (isSeasonAsked ||
          topic?.label === 'סנדלים' ||
          seasonFit(product.season, basket.season) !== 'clash') &&
        traits.every((trait) => hasTrait(product, trait)) &&
        features.every((feature) => product.features.includes(feature)) &&
        (maxPrice === null || priceOf(product) <= maxPrice),
    )
    .sort((a, b) => {
      const season = (product: Product) =>
        Number(seasonFit(product.season, basket.season) === 'match');
      return (
        (request.isCheap ? priceOf(a) - priceOf(b) : 0) ||
        season(b) - season(a) ||
        a.id.localeCompare(b.id)
      );
    });
}

/** Prefer separate garments; fall back to packs, counting the units inside. */
function pickForQuantity(
  products: Product[],
  units: number,
  wantsPack: boolean,
): Array<{ product: Product; quantity: number }> {
  if (wantsPack) {
    return products
      .filter((product) => product.packSize > 1)
      .slice(0, 1)
      .map((product) => ({ product, quantity: 1 }));
  }
  const singles = products.filter((product) => product.packSize === 1);
  const seen = new Set<string>();
  // Same-named products differ only by print, so spread over names first.
  const varied = [
    ...singles.filter((product) => !seen.has(product.name) && seen.add(product.name)),
    ...singles,
  ].filter((product, index, all) => all.indexOf(product) === index);

  const picks = varied.slice(0, units).map((product) => ({ product, quantity: 1 }));
  let covered = picks.length;
  if (picks.length > 0 && covered < units) {
    picks[0].quantity += units - covered;
    covered = units;
  }
  for (const product of products) {
    if (covered >= units) break;
    if (product.packSize === 1) continue;
    picks.push({ product, quantity: 1 });
    covered += product.packSize;
  }
  return picks;
}

/* ---------------------------------- Replies -------------------------------- */

const traitLabel = (trait: Trait): string =>
  TRAITS.find((entry) => entry.trait === trait)?.label ?? '';

/** Repeats the ask back, e.g. "מכנסיים ארוכים בצבע ורוד עד 100 ₪". */
function describe(request: Request, topic: Topic | null): string {
  const isColor = (name: string) =>
    FEATURES.some((feature) => feature.name === name && feature.kind === 'color');
  const colors = request.features.filter(isColor);
  const motifs = request.features.filter((name) => !isColor(name));
  return [
    topic?.label ?? 'מוצרים',
    ...request.traits.map(traitLabel),
    ...(colors.length > 0 ? [`בצבע ${colors.join(' ו')}`] : []),
    ...(motifs.length > 0 ? [`עם ${motifs.join(' ו')}`] : []),
    ...(request.size
      ? [`במידה ${'code' in request.size ? request.size.code : request.size.name}`]
      : []),
    ...(request.maxPrice !== null ? [`עד ${formatPrice(request.maxPrice)}`] : []),
  ].join(' ');
}

const lineText = ({ product, selectedVariant, quantity }: BasketItem): string => {
  const details = [
    ...(selectedVariant?.size ? [`מידה ${selectedVariant.size}`] : []),
    formatPrice(selectedVariant?.price ?? product.price),
    ...(quantity > 1 ? [`${quantity} יחידות`] : []),
  ];
  return `${product.name} (${details.join(', ')})`;
};

export interface ChatReply {
  basket: GeneratedBasket;
  text: string;
  products: ChatProduct[];
  /** Search on Shilav's own site, when the ask is outside the basket. */
  link?: { label: string; url: string };
  memory: ChatMemory;
}

/** What follow-ups such as "משהו אחר" or "עוד אחד" refer to. */
export interface ChatMemory {
  topic: Topic | null;
  request: Request | null;
  addedIds: string[];
  /** Everything already offered, so "אחר" never repeats itself. */
  seenIds: string[];
  /** Basket before the last change made here. */
  before: GeneratedBasket | null;
}

export const EMPTY_MEMORY: ChatMemory = {
  topic: null,
  request: null,
  addedIds: [],
  seenIds: [],
  before: null,
};

const HELP =
  'אפשר לבקש ממני להוסיף, להסיר או להחליף פריטים. למשל: ״עוד שני זוגות מכנסיים״, ״מעיל בצבע חום״, ״חבילת חיתולים״ או ״תחליפי את הכובע״.';

function createItem(
  product: Product,
  variant: ProductVariant | null,
  quantity: number,
  request: Request,
  basket: GeneratedBasket,
): BasketItem {
  return {
    id: lineId(product, variant),
    product,
    quantity,
    score: 0,
    reason: [
      'הוספנו לפי הבקשה שלכם בצ׳אט.',
      ...(product.season === basket.season ? [`מתאים ל${SEASON_LABELS[basket.season]}.`] : []),
      ...(product.packSize > 1 ? [`זה מארז של ${product.packSize}.`] : []),
      ...(!variant && product.variants.length > 1 ? ['נשאר לבחור מידה.'] : []),
    ].join(' '),
    closesGap: null,
    trigger: 'requested',
    selectedVariant: variant,
    parentAdjusted: true,
  };
}

/** Add one product the parent tapped in the chat. */
export function addFromChat(basket: GeneratedBasket, option: ChatProduct): GeneratedBasket {
  if (basket.items.some((item) => item.product.id === option.product.id)) return basket;
  const item = createItem(option.product, option.variant, 1, parseRequest(''), basket);
  return withRecalculatedTotals({ ...basket, items: [...basket.items, item] });
}

/* --------------------------------- Handling -------------------------------- */

interface StepResult {
  basket: GeneratedBasket;
  text: string;
  products?: ChatProduct[];
  addedIds?: string[];
  link?: ChatReply['link'];
  /** Lines taken out, which a following preference should replace. */
  removed?: BasketItem[];
}

const storeSearch = (query: string): NonNullable<ChatReply['link']> => ({
  label: `לחפש ״${query}״ באתר שילב`,
  url: `${SHILAV_ORIGIN}/search?q=${encodeURIComponent(query)}`,
});

function matchingLines(request: Request, topic: Topic | null, basket: GeneratedBasket) {
  return basket.items.filter(
    (item) =>
      (topic ? matchesTopic(item.product, topic) : true) &&
      request.traits.every((trait) => hasTrait(item.product, trait)) &&
      request.features.every((feature) => item.product.features.includes(feature)),
  );
}

/** Closest alternatives when nothing matches everything that was asked. */
function nearMisses(
  request: Request,
  topic: Topic | null,
  context: Context,
  exclude: ReadonlySet<string>,
): StepResult {
  const { basket } = context;
  const asked = describe(request, topic);
  if (topic && matchingLines(request, topic, basket).length > 0) {
    return { basket, text: `לא מצאתי עוד ${asked} במלאי, חוץ ממה שכבר בסל.` };
  }
  const steps: Array<{ relax: Relax[]; applies: boolean }> = [
    { relax: ['price'], applies: request.maxPrice !== null },
    { relax: ['features'], applies: request.features.length > 0 },
    { relax: ['traits'], applies: request.traits.length > 0 },
    { relax: ['price', 'features', 'traits'], applies: true },
  ];
  for (const { relax, applies } of steps) {
    if (!applies) continue;
    const close = topic ? search(request, topic, context, exclude, relax).slice(0, 3) : [];
    if (close.length > 0) {
      return {
        basket,
        text: `לא מצאתי במלאי ${asked}. הנה מה שהכי קרוב, ואפשר להוסיף בלחיצה:`,
        products: toOptions(close, request, basket),
      };
    }
  }
  return {
    basket,
    text: `לא מצאתי כרגע ${asked} שמתאימים לגיל ולמידה ונמצאים במלאי.`,
    link: storeSearch(topic?.label ?? request.features.join(' ')),
  };
}

const toOptions = (
  products: Product[],
  request: Request,
  basket: GeneratedBasket,
): ChatProduct[] =>
  products.map((product) => ({
    product,
    variant: variantFor(product, request.size, basket.targetSize).variant,
    state: 'option',
  }));

function add(
  request: Request,
  topic: Topic | null,
  context: Context,
  seen: ReadonlySet<string>,
): StepResult {
  const { basket } = context;

  // "עוד חבילת חיתולים" means more of the ones already chosen.
  const isRestock =
    topic !== null &&
    topic.categories.every((category) => ESSENTIALS.includes(category)) &&
    test(words('עוד'), request.text) &&
    request.size === null;

  if ((request.isSame || isRestock) && topic) {
    const line = matchingLines(request, topic, basket).at(-1);
    if (line) {
      const extra = Math.min(request.quantity ?? 1, MAX_QUANTITY);
      const items = basket.items.map((item) =>
        item === line
          ? { ...item, quantity: item.quantity + extra, parentAdjusted: true }
          : item,
      );
      return {
        basket: withRecalculatedTotals({ ...basket, items }),
        text: `הגדלתי את הכמות של ${line.product.name} ל-${line.quantity + extra}.`,
        products: [{ product: line.product, variant: line.selectedVariant, state: 'added' }],
      };
    }
  }

  const inBasket = new Set(basket.items.map((item) => item.product.id));
  const exclude = new Set([...inBasket, ...seen]);
  const units = Math.min(Math.max(request.quantity ?? 1, 1), MAX_QUANTITY);
  // With a pack, the number says what is inside it ("מארז 3 מכנסיים").
  const isPack =
    request.wantsPack && !topic?.categories.some((category) => ESSENTIALS.includes(category));
  const picks = pickForQuantity(search(request, topic, context, exclude), units, isPack);
  if (picks.length === 0) return nearMisses(request, topic, context, inBasket);

  const added = picks.map(({ product, quantity }) =>
    createItem(
      product,
      variantFor(product, request.size, basket.targetSize).variant,
      quantity,
      request,
      basket,
    ),
  );
  const found = added.reduce((sum, item) => sum + item.quantity * item.product.packSize, 0);
  const notes = [
    ...((request.quantity ?? 1) > MAX_QUANTITY
      ? [`אפשר להוסיף עד ${MAX_QUANTITY} יחידות בבקשה אחת.`]
      : []),
    ...(found < units ? [`מצאתי רק ${found} במלאי.`] : []),
    ...(added.some((item) => !item.selectedVariant && item.product.variants.length > 1)
      ? ['צריך עוד לבחור מידה בכרטיס המוצר.']
      : []),
  ];
  return {
    basket: withRecalculatedTotals({ ...basket, items: [...basket.items, ...added] }),
    text: [`הוספתי לסל: ${added.map(lineText).join(', ')}.`, ...notes].join(' '),
    products: added.map((item) => ({
      product: item.product,
      variant: item.selectedVariant,
      state: 'added',
    })),
    addedIds: added.map((item) => item.product.id),
  };
}

function remove(request: Request, topic: Topic | null, context: Context): StepResult {
  const { basket } = context;
  const lines = matchingLines(request, topic, basket);
  if (lines.length === 0) {
    return { basket, text: `אין כרגע בסל ${describe(request, topic)}.`, removed: [] };
  }

  // "תורידי מכנסיים אחד" takes out that many units, newest lines first.
  let left = request.quantity ?? Infinity;
  const removed: BasketItem[] = [];
  const kept: BasketItem[] = [];
  for (const item of [...basket.items].reverse()) {
    const take = lines.includes(item) ? Math.min(item.quantity, left) : 0;
    left -= take;
    if (take > 0) removed.push({ ...item, quantity: take });
    if (take < item.quantity) kept.unshift({ ...item, quantity: item.quantity - take });
  }
  return {
    basket: withRecalculatedTotals({ ...basket, items: kept }),
    text: `הסרתי מהסל: ${removed.map((item) => item.product.name).join(', ')}.`,
    removed,
  };
}

/** Replace lines with other products, keeping each line's place and unit count. */
function swapLines(
  lines: BasketItem[],
  request: Request,
  topic: Topic | null,
  context: Context,
  seen: ReadonlySet<string>,
): StepResult {
  const { basket } = context;
  const used = new Set([...basket.items.map((item) => item.product.id), ...seen]);
  const swaps = new Map<BasketItem, BasketItem>();
  for (const line of lines) {
    const target: Topic = topic ?? {
      label: CATEGORY_LABELS[line.product.category],
      stems: [],
      categories: [line.product.category],
    };
    const isAboutColor = request.isRecolor || request.features.length > 0;
    const found = search(request, target, context, used).filter(
      (product) =>
        !request.isRecolor ||
        (product.color !== line.product.color &&
          (product.color !== null || isSameModel(product, line.product))),
    );
    // A colour change should keep the garment itself whenever the store allows it.
    const sorted = isAboutColor
      ? [
          ...found.filter((product) => isSameModel(product, line.product)),
          ...found.filter((product) => !isSameModel(product, line.product)),
        ]
      : found;
    const pool = sorted.filter(
      (product) =>
        !request.isCheap ||
        (variantFor(product, request.size, basket.targetSize).variant?.price ?? product.price) <
          itemPrice(line),
    );
    const next =
      pool.find((product) => product.packSize === line.product.packSize) ?? pool.at(0);
    if (!next) continue;
    used.add(next.id);
    const { variant } = variantFor(next, request.size, basket.targetSize);
    swaps.set(line, createItem(next, variant, line.quantity, request, basket));
  }
  if (swaps.size === 0 && request.isCheap) {
    return { basket, text: 'זה כבר הכי זול שמצאתי במלאי במידה הזאת.' };
  }
  if (swaps.size === 0) {
    return nearMisses(
      request,
      topic,
      context,
      new Set(basket.items.map((item) => item.product.id)),
    );
  }
  const items = basket.items.map((item) => swaps.get(item) ?? item);
  const added = [...swaps.values()];
  return {
    basket: withRecalculatedTotals({ ...basket, items }),
    text: [...swaps]
      .map(([from, to]) => `במקום ${from.product.name} שמתי ${lineText(to)}.`)
      .join(' '),
    products: added.map((item) => ({
      product: item.product,
      variant: item.selectedVariant,
      state: 'added',
    })),
    addedIds: added.map((item) => item.product.id),
  };
}

function show(
  request: Request,
  topic: Topic | null,
  context: Context,
  seen: ReadonlySet<string>,
): StepResult {
  const { basket } = context;
  const inBasket = new Set(basket.items.map((item) => item.product.id));
  const found = search(request, topic, context, new Set([...inBasket, ...seen]));
  if (found.length === 0) return nearMisses(request, topic, context, inBasket);
  return {
    basket,
    text: `מצאתי ${found.length === 1 ? 'אפשרות אחת' : `${found.length} אפשרויות`}: ${describe(request, topic)}. אפשר להוסיף בלחיצה:`,
    products: toOptions(found.slice(0, 4), request, basket),
  };
}

/** Whole-message intents that are not about a particular item. */
function handleGeneral(
  message: string,
  context: Context,
  memory: ChatMemory,
): StepResult | null {
  const text = normalizeHebrew(message);
  const { basket, catalog } = context;
  const hasTopic = findMentions(text).length > 0;
  if (hasTopic) return null;

  if (/^(?:תבטל|בטל|לבטל|ביטול|תחזיר|תחזירי|להחזיר)/.test(text)) {
    return memory.before
      ? { basket: memory.before, text: 'ביטלתי את השינוי האחרון.' }
      : { basket, text: 'אין שינוי אחרון לבטל.' };
  }

  const { size } = parseSize(text);
  const step = /מידה (?:אחת )?(?:יותר )?(?:גדולה|מעל|למעלה)|לעלות מידה/.test(text)
    ? 1
    : /מידה (?:אחת )?(?:יותר )?(?:קטנה|מתחת|למטה)|לרדת מידה/.test(text)
      ? -1
      : 0;
  const stepped = step ? SIZE_ORDER[SIZE_ORDER.indexOf(basket.targetSize) + step] : undefined;
  if (step && !stepped) return { basket, text: 'זו כבר המידה האחרונה בסולם.' };
  const code = stepped ?? (size && 'code' in size ? size.code : undefined);
  if (code) {
    const result = updateBasketSizes(basket, code, catalog);
    return { basket: result.basket, text: result.message };
  }

  if (/כמה (?:זה |הכל |הסל )?(?:עולה|יוצא|יעלה)|מה המחיר|סהכ/.test(text)) {
    return {
      basket,
      text: `הסל עולה ${formatPrice(basket.totalPrice)} לפני משלוח.`,
    };
  }
  if (/מה יש (?:לי )?(?:ב|ל)?(?:ה)?סל|מה בסל/.test(text)) {
    return {
      basket,
      text:
        basket.items.length > 0
          ? `בסל יש: ${basket.items.map(lineText).join(', ')}.`
          : 'הסל ריק כרגע. מה להוסיף?',
    };
  }
  if (
    /(?:תרוקנ\S*|לרוקנ|תמחק\S*|תוריד\S*|להסיר|תסיר\S*) ?(?:את )?(?:הכל|הסל|כל הסל)/.test(text)
  ) {
    return {
      basket: withRecalculatedTotals({ ...basket, items: [] }),
      text: 'רוקנתי את הסל. אפשר לכתוב ״ביטול״ כדי להחזיר הכול.',
    };
  }
  if (/^(?:תודה|מעולה|אחלה|מושלמ|סבבה)/.test(text)) {
    return { basket, text: 'בשמחה. יש עוד משהו להוסיף?' };
  }
  if (/^(?:היי|הי|שלומ|אהלנ|בוקר|ערב|עזרה|מה אפשר)/.test(text) && !test(ADD, text)) {
    return { basket, text: HELP };
  }
  return null;
}

/** Handle one message. Pure: returns the new basket, the reply and the memory. */
export function handleChatMessage(
  message: string,
  context: Context,
  memory: ChatMemory,
): ChatReply {
  const general = handleGeneral(message, context, memory);
  if (general) {
    const changed = general.basket !== context.basket;
    return {
      basket: general.basket,
      text: general.text,
      products: [],
      memory: { ...memory, before: changed ? context.basket : memory.before },
    };
  }

  let { basket } = context;
  let current = memory;
  const texts: string[] = [];
  const products: ChatProduct[] = [];
  let link: ChatReply['link'];
  let justRemoved: BasketItem[] | null = null;

  const requests = parseMessage(message);
  for (const [index, request] of requests.entries()) {
    if (!request.topic && test(words(...FOOD), request.text)) {
      const offer = show(
        { ...parseRequest(''), text: request.text },
        FEEDING_TOPIC,
        { ...context, basket },
        new Set(),
      );
      texts.push('לא מצאתי אצל שילב מזון לתינוקות, אבל יש כל מה שצריך לארוחה:');
      products.push(...(offer.products ?? []));
      current = { ...current, topic: FEEDING_TOPIC };
      continue;
    }

    const outside = OUTSIDE_TOPICS.find((term) => test(words(term), request.text));
    if (!request.topic && outside) {
      texts.push(`אי אפשר להוסיף מכאן ${outside}, אבל אפשר לחפש באתר של שילב.`);
      link = storeSearch(outside);
      continue;
    }

    const hasDetails =
      request.traits.length > 0 ||
      request.features.length > 0 ||
      request.maxPrice !== null ||
      request.size !== null ||
      request.isCheap ||
      request.isRecolor ||
      request.isOther;
    // "משהו עם דובי" starts a new search; "משהו בכחול" still means the last item.
    const isOpenSearch =
      test(SOMETHING, request.text) &&
      request.features.some((name) =>
        FEATURES.some((feature) => feature.name === name && feature.kind === 'motif'),
      );
    // Words alone are not a follow-up: without a clear ask nothing may change.
    const isClear =
      hasDetails || request.action !== null || request.quantity !== null || request.isSame;
    const isFollowUp = !request.topic && !isOpenSearch && current.topic !== null && isClear;
    const topic = request.topic ?? (isFollowUp ? current.topic : null);
    if (!topic && request.features.length === 0) {
      if (index === 0 || texts.length === 0) texts.push(`לא הבנתי את הבקשה. ${HELP}`);
      continue;
    }

    const step: Context = { ...context, basket };
    const seen = new Set(request.isOther || isFollowUp ? current.seenIds : []);
    const lastAdded = basket.items.filter((item) => current.addedIds.includes(item.product.id));

    let result: StepResult;
    if (request.action === 'remove') {
      const scoped =
        isFollowUp && !hasDetails && lastAdded.length > 0
          ? {
              basket: withRecalculatedTotals({
                ...basket,
                items: basket.items.filter((item) => !lastAdded.includes(item)),
              }),
              text: `הסרתי מהסל: ${lastAdded.map((item) => item.product.name).join(', ')}.`,
              removed: lastAdded,
            }
          : remove(request, topic, step);
      result = scoped;
    } else if (request.action === 'prefer' && justRemoved && justRemoved.length > 0) {
      // "לא רוצה קצרים, מעדיפה ארוכים": bring back as many as were taken out.
      const units = justRemoved.reduce((sum, item) => sum + item.quantity, 0);
      result = add({ ...request, quantity: request.quantity ?? units }, topic, step, seen);
    } else if (request.action === 'swap' || request.action === 'prefer') {
      // "בצבע אחר" right after adding is about what was just added.
      const lines =
        isFollowUp && lastAdded.length > 0
          ? lastAdded
          : topic
            ? basket.items.filter((item) => matchesTopic(item.product, topic))
            : lastAdded;
      const wrong = lines.filter(
        (item) =>
          !request.traits.every((trait) => hasTrait(item.product, trait)) ||
          !request.features.every((feature) => item.product.features.includes(feature)),
      );
      if (lines.length === 0) result = add(request, topic, step, seen);
      else if (request.action === 'prefer' && hasDetails && wrong.length === 0) {
        result = { basket, text: `כבר יש בסל ${describe(request, topic)}.` };
      } else {
        const targets = hasDetails && wrong.length > 0 ? wrong : lines;
        result = swapLines(targets, request, topic, step, seen);
      }
    } else if (request.action === 'show') {
      result = show(request, topic, step, seen);
    } else if (isFollowUp && hasDetails && request.action === null && lastAdded.length > 0) {
      // "בכחול", "משהו אחר", "יותר זול": adjust what was just added.
      result = swapLines(lastAdded, request, topic, step, seen);
    } else {
      result = add(request, topic, step, seen);
    }

    if (result.basket !== basket) current = { ...current, before: context.basket };
    basket = result.basket;
    texts.push(result.text);
    products.push(...(result.products ?? []));
    link = result.link ?? link;
    justRemoved = result.removed ?? null;
    current = {
      ...current,
      topic,
      request,
      addedIds: result.addedIds ?? (result.removed ? [] : current.addedIds),
      seenIds: [
        ...(topic === current.topic ? current.seenIds : []),
        ...(result.products ?? []).map(({ product }) => product.id),
      ],
    };
  }

  // Products removed again later in the same message are not shown as added.
  const inBasket = new Set(basket.items.map((item) => item.product.id));
  return {
    basket,
    text: [...new Set(texts)].join(' '),
    products: products.filter(
      ({ product, state }, index) =>
        (state === 'option' || inBasket.has(product.id)) &&
        products.findIndex((other) => other.product.id === product.id) === index,
    ),
    link,
    memory: current,
  };
}

/** Opening line, naming what the chat can do for this basket. */
export const greeting = (babyName: string, basket: GeneratedBasket): string =>
  `מה עוד תרצו ל${babyName}? כתבו לי במילים שלכם, ואחפש במה שיש עכשיו במלאי אצל שילב, ב${getSizeBand(basket.targetSize).label}.`;
