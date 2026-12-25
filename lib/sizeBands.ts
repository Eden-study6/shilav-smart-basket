import type { SizeBand, SizeCode } from './types';

/**
 * The sizing ladder, smallest to largest.
 *
 * Shilav names its sizes by age ("3-6m", "4Y"); the cm codes are the common
 * European equivalents. Ages describe an average child, not any individual one.
 */
export const SIZE_BANDS: SizeBand[] = [
  {
    code: 'XXSNB',
    label: 'מידה XXSNB (לפגים)',
    short: ['לפגים', ''],
    ageRange: { minMonths: 0, maxMonths: 0 },
    stage: 'newborn',
  },
  {
    code: 'XSNB',
    label: 'מידה XSNB (לפגים)',
    short: ['לפגים', ''],
    ageRange: { minMonths: 0, maxMonths: 0 },
    stage: 'newborn',
  },
  {
    code: 'SNB',
    label: 'מידה SNB (ליילודים קטנים)',
    short: ['יילודים', 'קטנים'],
    ageRange: { minMonths: 0, maxMonths: 0 },
    stage: 'newborn',
  },
  {
    code: '50-56',
    label: 'מידה 50-56 (יילוד עד חודשיים)',
    short: ['0-2', 'חודשים'],
    ageRange: { minMonths: 0, maxMonths: 2 },
    stage: 'newborn',
  },
  {
    code: '62',
    label: 'מידה 62 (2-4 חודשים)',
    short: ['2-4', 'חודשים'],
    ageRange: { minMonths: 2, maxMonths: 4 },
    stage: 'newborn',
  },
  {
    code: '68',
    label: 'מידה 68 (4-6 חודשים)',
    short: ['4-6', 'חודשים'],
    ageRange: { minMonths: 4, maxMonths: 6 },
    stage: 'early_infant',
  },
  {
    code: '74',
    label: 'מידה 74 (6-9 חודשים)',
    short: ['6-9', 'חודשים'],
    ageRange: { minMonths: 6, maxMonths: 9 },
    stage: 'sitting',
  },
  {
    code: '80',
    label: 'מידה 80 (9-12 חודשים)',
    short: ['9-12', 'חודשים'],
    ageRange: { minMonths: 9, maxMonths: 12 },
    stage: 'crawling',
  },
  {
    code: '86',
    label: 'מידה 86 (12-18 חודשים)',
    short: ['12-18', 'חודשים'],
    ageRange: { minMonths: 12, maxMonths: 18 },
    stage: 'first_steps',
  },
  {
    code: '92',
    label: 'מידה 92 (18-24 חודשים)',
    short: ['18-24', 'חודשים'],
    ageRange: { minMonths: 18, maxMonths: 24 },
    stage: 'toddler',
  },
  {
    code: '98',
    label: 'מידה 98 (24-36 חודשים)',
    short: ['24-36', 'חודשים'],
    ageRange: { minMonths: 24, maxMonths: 36 },
    stage: 'independent',
  },
  {
    code: '104',
    label: 'מידה 104 (גיל 3)',
    short: ['גיל 3', ''],
    ageRange: { minMonths: 36, maxMonths: 48 },
    stage: 'independent',
  },
  {
    code: '110',
    label: 'מידה 110 (גיל 4)',
    short: ['גיל 4', ''],
    ageRange: { minMonths: 48, maxMonths: 60 },
    stage: 'independent',
  },
  {
    code: '116',
    label: 'מידה 116 (גיל 5)',
    short: ['גיל 5', ''],
    ageRange: { minMonths: 60, maxMonths: 72 },
    stage: 'independent',
  },
  {
    code: '122',
    label: 'מידה 122 (גיל 6)',
    short: ['גיל 6', ''],
    ageRange: { minMonths: 72, maxMonths: 84 },
    stage: 'independent',
  },
];

/** Sizes the store names directly, which no age may be mapped onto. */
export const PRETERM_SIZES: ReadonlySet<SizeCode> = new Set<SizeCode>(['XXSNB', 'XSNB', 'SNB']);
