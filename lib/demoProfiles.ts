/**
 * Demo parents and the developmental checklist.
 *
 * The people and their past orders are invented for the demo. Products are not:
 * they are always read live from the store (see `shilavApi.ts`).
 */
import type { CustomerProfile, MilestoneRule, PurchaseHistory } from './types';

export const MILESTONE_RULES: MilestoneRule[] = [
  {
    id: 'm-newborn',
    stage: 'newborn',
    title: 'יילוד – 0 עד 3 חודשים',
    description:
      'הימים הראשונים בבית: התינוק ישן רוב שעות היממה, מתקשה לווסת חום גוף וזקוק להחלפות בגדים תכופות.',
    ageRange: { minMonths: 0, maxMonths: 3 },
    requiredCategories: ['bodysuit', 'footie', 'sleep_sack', 'bedding'],
    optionalCategories: ['bath_care', 'hat_accessories'],
    minimumQuantityPerCategory: 2,
    priority: 10,
    parentingTip: 'שכבה אחת יותר ממה שנוח לכם – כך תדעו שהתינוק מכוסה מספיק בלי להתחמם יתר על המידה.',
  },
  {
    id: 'm-early-infant',
    stage: 'early_infant',
    title: 'תינוק צעיר – 3 עד 6 חודשים',
    description:
      'התינוק מתחיל להתהפך, מכניס הכול לפה ומתעורר פחות בלילה. הבגדים צריכים להיות נוחים לתנועה.',
    ageRange: { minMonths: 3, maxMonths: 6 },
    requiredCategories: ['bodysuit', 'footie', 'sleep_sack'],
    optionalCategories: ['toys_development', 'bath_care', 'outerwear'],
    minimumQuantityPerCategory: 2,
    priority: 8,
    parentingTip: 'זה הזמן לבדוק מידות – תינוקות קופצים מידה שלמה בין 3 ל-6 חודשים.',
  },
  {
    id: 'm-sitting',
    stage: 'sitting',
    title: 'שלב הישיבה – 6 עד 9 חודשים',
    description:
      'התינוק יושב יציב, מושיט יד לחפצים ומתחיל לטעום מזון מוצק. מתחילה תקופת הגמילה מהנקה או מבקבוק.',
    ageRange: { minMonths: 6, maxMonths: 9 },
    requiredCategories: ['feeding_set', 'bodysuit', 'crawling_pants'],
    optionalCategories: ['toys_development', 'socks_shoes', 'sleep_sack'],
    minimumQuantityPerCategory: 1,
    priority: 9,
    parentingTip: 'סינר עם מגש איסוף חוסך שטיפת רצפה אחרי כל ארוחה – הפריט הכי משתלם בשלב הזה.',
  },
  {
    id: 'm-crawling',
    stage: 'crawling',
    title: 'שלב הזחילה – 9 עד 12 חודשים',
    description:
      'התינוק זוחל, מתרומם לעמידה ומכסה מרחקים על הרצפה. הברכיים וכפות הרגליים חשופות לשפשופים והחלקה.',
    ageRange: { minMonths: 9, maxMonths: 12 },
    requiredCategories: ['crawling_pants', 'socks_shoes', 'feeding_set'],
    optionalCategories: ['first_walk', 'toys_development', 'outerwear'],
    minimumQuantityPerCategory: 2,
    priority: 9,
    parentingTip: 'מכנסיים עם ברכיות מרופדות מאריכים את זמן הזחילה על הרצפה בלי אדמומיות בברכיים.',
  },
  {
    id: 'm-first-steps',
    stage: 'first_steps',
    title: 'צעדים ראשונים – 12 עד 18 חודשים',
    description:
      'הפעוט עומד לבד ומתחיל ללכת. כף הרגל זקוקה לתמיכה גמישה, והבגדים צריכים לאפשר טווח תנועה מלא.',
    ageRange: { minMonths: 12, maxMonths: 18 },
    requiredCategories: ['first_walk', 'crawling_pants', 'outerwear'],
    optionalCategories: ['sleep_sack', 'feeding_set', 'hat_accessories'],
    minimumQuantityPerCategory: 1,
    priority: 8,
    parentingTip: 'נעל ראשונה צריכה סוליה גמישה שמתקפלת ביד – סוליה קשיחה מפריעה ללמידת ההליכה.',
  },
  {
    id: 'm-toddler',
    stage: 'toddler',
    title: 'פעוט – 18 עד 24 חודשים',
    description:
      'הפעוט הולך בביטחון, רץ ומטפס, ומתעקש לעשות דברים בעצמו – כולל להתלבש ולאכול לבד.',
    ageRange: { minMonths: 18, maxMonths: 24 },
    requiredCategories: ['crawling_pants', 'feeding_set', 'outerwear', 'socks_shoes'],
    optionalCategories: ['toys_development', 'sleep_sack'],
    minimumQuantityPerCategory: 2,
    priority: 7,
    parentingTip: 'בגדים עם גומי רחב במותן מאפשרים לפעוט להתלבש לבד ומקדמים עצמאות.',
  },
  {
    id: 'm-independent',
    stage: 'independent',
    title: 'עצמאות – 24 עד 36 חודשים',
    description:
      'שלב הגמילה מחיתולים והמעבר למיטה. הפעוט אוכל עם כלים, בוחר בגדים ורוצה שליטה על השגרה שלו.',
    ageRange: { minMonths: 24, maxMonths: 36 },
    requiredCategories: ['feeding_set', 'outerwear', 'sleep_sack'],
    optionalCategories: ['socks_shoes', 'toys_development', 'hat_accessories'],
    minimumQuantityPerCategory: 1,
    priority: 6,
    parentingTip: 'שק שינה עם פתחי רגליים מאפשר מעבר בטוח למיטה רגילה בלי לוותר על החום בלילה.',
  },
];

const PROFILES: Array<Omit<CustomerProfile, 'babyAgeMonths'>> = [
  {
    id: 'c001',
    name: 'נועה לוי',
    email: 'noa.levi@example.co.il',
    phone: '052-4471902',
    city: 'תל אביב',
    babyName: 'איתי',
    babyGender: 'boy',
    babyBirthDate: '2026-07-14',
    preferredCategories: ['bodysuit', 'footie', 'bedding'],
    averageOrderValue: 320,
    loyaltyTier: 'silver',
    lastPurchaseDate: '2026-08-22',
    marketingOptIn: true,
  },
  {
    id: 'c002',
    name: 'מיכל בן דוד',
    email: 'michal.bd@example.co.il',
    phone: '054-8823317',
    city: 'ירושלים',
    babyName: 'שירה',
    babyGender: 'girl',
    babyBirthDate: '2026-04-03',
    preferredCategories: ['bodysuit', 'sleep_sack', 'bath_care'],
    averageOrderValue: 450,
    loyaltyTier: 'gold',
    lastPurchaseDate: '2026-06-08',
    marketingOptIn: true,
  },
  {
    id: 'c003',
    name: 'יעל כהן',
    email: 'yael.cohen@example.co.il',
    phone: '050-3316748',
    city: 'חיפה',
    babyName: 'דניאל',
    babyGender: 'boy',
    babyBirthDate: '2026-02-11',
    preferredCategories: ['feeding_set', 'toys_development'],
    averageOrderValue: 280,
    loyaltyTier: null,
    lastPurchaseDate: '2026-05-19',
    marketingOptIn: true,
  },
  {
    id: 'c004',
    name: 'רונית אזולאי',
    email: 'ronit.azoulay@example.co.il',
    phone: '053-9902146',
    city: 'באר שבע',
    babyName: 'מאיה',
    babyGender: 'girl',
    babyBirthDate: '2025-11-05',
    preferredCategories: ['crawling_pants', 'socks_shoes', 'feeding_set'],
    averageOrderValue: 390,
    loyaltyTier: 'gold',
    lastPurchaseDate: '2026-08-12',
    marketingOptIn: true,
  },
  {
    id: 'c005',
    name: 'תמר שפירא',
    email: 'tamar.shapira@example.co.il',
    phone: '058-7714503',
    city: 'מודיעין',
    babyName: 'יהלי',
    babyGender: 'unisex',
    babyBirthDate: '2025-06-21',
    preferredCategories: ['first_walk', 'outerwear', 'crawling_pants'],
    averageOrderValue: 520,
    loyaltyTier: 'platinum',
    lastPurchaseDate: '2026-09-01',
    marketingOptIn: true,
  },
  {
    id: 'c006',
    name: 'שני מזרחי',
    email: 'shani.mizrahi@example.co.il',
    phone: '052-6640829',
    city: 'נתניה',
    babyName: 'אלמה',
    babyGender: 'girl',
    babyBirthDate: '2024-07-08',
    preferredCategories: ['feeding_set', 'outerwear', 'sleep_sack'],
    averageOrderValue: 300,
    loyaltyTier: 'silver',
    lastPurchaseDate: '2026-05-27',
    marketingOptIn: false,
  },
];

/** Whole months between a birth date and `now`. */
export function ageInMonths(birthDate: string, now: Date): number {
  const birth = new Date(`${birthDate}T00:00:00Z`);
  const months =
    (now.getUTCFullYear() - birth.getUTCFullYear()) * 12 +
    now.getUTCMonth() -
    birth.getUTCMonth() -
    (now.getUTCDate() < birth.getUTCDate() ? 1 : 0);
  return Math.max(0, months);
}

/** The demo profiles, aged to today. */
export const getCustomers = (now: Date): CustomerProfile[] =>
  PROFILES.map((profile) => ({
    ...profile,
    babyAgeMonths: ageInMonths(profile.babyBirthDate, now),
  }));

/** Invented past orders, kept by kind of item rather than by product. */
export const PURCHASE_HISTORY: PurchaseHistory[] = [
  { id: 'h001', customerId: 'c001', category: 'bodysuit', label: 'בגדי גוף ליילוד', purchaseDate: '2026-07-02', quantity: 2, size: '50-56', channel: 'online' },
  { id: 'h002', customerId: 'c001', category: 'bodysuit', label: 'בגדי גוף קצרים', purchaseDate: '2026-08-22', quantity: 2, size: '50-56', channel: 'online' },
  { id: 'h003', customerId: 'c001', category: 'bedding', label: 'חיתולי טטרא', purchaseDate: '2026-08-22', quantity: 1, size: null, channel: 'app' },
  { id: 'h004', customerId: 'c002', category: 'bodysuit', label: 'בגדי גוף ליילוד', purchaseDate: '2026-05-18', quantity: 2, size: '50-56', channel: 'store' },
  { id: 'h005', customerId: 'c002', category: 'sleep_sack', label: 'שק שינה לקיץ', purchaseDate: '2026-06-04', quantity: 1, size: null, channel: 'online' },
  { id: 'h006', customerId: 'c002', category: 'bath_care', label: "מגבת קפוצ'ון", purchaseDate: '2026-06-04', quantity: 1, size: null, channel: 'online' },
  { id: 'h007', customerId: 'c002', category: 'footie', label: 'אוברול קצר', purchaseDate: '2026-06-08', quantity: 1, size: '62', channel: 'online' },
  { id: 'h008', customerId: 'c003', category: 'bodysuit', label: 'בגד גוף ליילוד', purchaseDate: '2026-03-08', quantity: 1, size: '50-56', channel: 'store' },
  { id: 'h009', customerId: 'c003', category: 'feeding_set', label: 'סינר סיליקון', purchaseDate: '2026-05-19', quantity: 1, size: null, channel: 'app' },
  { id: 'h010', customerId: 'c003', category: 'toys_development', label: 'צעצוע התפתחות', purchaseDate: '2026-05-19', quantity: 1, size: null, channel: 'app' },
  { id: 'h011', customerId: 'c004', category: 'crawling_pants', label: 'מכנסיים קצרים', purchaseDate: '2026-08-12', quantity: 2, size: '80', channel: 'online' },
  { id: 'h012', customerId: 'c004', category: 'feeding_set', label: 'סט אוכל ראשון', purchaseDate: '2026-05-30', quantity: 1, size: null, channel: 'store' },
  { id: 'h013', customerId: 'c004', category: 'feeding_set', label: 'כוס אימון', purchaseDate: '2026-08-12', quantity: 1, size: null, channel: 'app' },
  { id: 'h014', customerId: 'c004', category: 'bodysuit', label: 'בגד גוף', purchaseDate: '2026-04-22', quantity: 1, size: '68', channel: 'online' },
  { id: 'h015', customerId: 'c005', category: 'first_walk', label: 'נעלי צעד ראשון', purchaseDate: '2026-07-11', quantity: 1, size: null, channel: 'store' },
  { id: 'h016', customerId: 'c005', category: 'socks_shoes', label: 'גרביים', purchaseDate: '2026-07-11', quantity: 2, size: null, channel: 'store' },
  { id: 'h017', customerId: 'c005', category: 'crawling_pants', label: 'מכנסיים קצרים', purchaseDate: '2026-09-01', quantity: 1, size: '86', channel: 'online' },
  { id: 'h018', customerId: 'c005', category: 'footie', label: 'אוברול חם', purchaseDate: '2026-03-19', quantity: 1, size: '80', channel: 'online' },
  { id: 'h019', customerId: 'c006', category: 'feeding_set', label: 'סינרים', purchaseDate: '2025-09-14', quantity: 2, size: null, channel: 'store' },
  { id: 'h020', customerId: 'c006', category: 'outerwear', label: 'מעיל', purchaseDate: '2025-12-02', quantity: 1, size: '86', channel: 'online' },
  { id: 'h021', customerId: 'c006', category: 'hat_accessories', label: 'כובע שמש', purchaseDate: '2026-05-27', quantity: 1, size: null, channel: 'app' },
  { id: 'h022', customerId: 'c003', category: 'footie', label: 'אוברול דק', purchaseDate: '2026-05-19', quantity: 2, size: '62', channel: 'app' },
  { id: 'h023', customerId: 'c006', category: 'crawling_pants', label: 'מכנסיים קצרים', purchaseDate: '2026-05-27', quantity: 2, size: '92', channel: 'app' },
];

export const getPurchaseHistoryForCustomer = (customerId: string): PurchaseHistory[] =>
  PURCHASE_HISTORY.filter((purchase) => purchase.customerId === customerId);
