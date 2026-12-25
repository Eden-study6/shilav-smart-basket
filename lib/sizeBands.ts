import type { SizeBand } from './types';

/**
 * Israeli retail sizing ladder for 0–36 months.
 *
 * Sizes are the European cm-based codes used on Shilav labels. The height and
 * weight windows follow the WHO child growth standards, which the Israeli
 * Ministry of Health (טיפת חלב) adopted as its national growth curves — the
 * figures here are the boy/girl medians rounded to the nearest half unit, so
 * they describe an average Israeli baby rather than any individual one.
 */
export const SIZE_BANDS: SizeBand[] = [
  {
    code: '50-56',
    label: 'מידה 50-56 (יילוד עד חודשיים)',
    ageRange: { minMonths: 0, maxMonths: 2 },
    heightCmRange: { min: 46, max: 58 },
    weightKgRange: { min: 2.5, max: 4.5 },
    stage: 'newborn',
  },
  {
    code: '62',
    label: 'מידה 62 (2-4 חודשים)',
    ageRange: { minMonths: 2, maxMonths: 4 },
    heightCmRange: { min: 56, max: 63 },
    weightKgRange: { min: 4.5, max: 6.5 },
    stage: 'newborn',
  },
  {
    code: '68',
    label: 'מידה 68 (4-6 חודשים)',
    ageRange: { minMonths: 4, maxMonths: 6 },
    heightCmRange: { min: 62, max: 68 },
    weightKgRange: { min: 6, max: 8 },
    stage: 'early_infant',
  },
  {
    code: '74',
    label: 'מידה 74 (6-9 חודשים)',
    ageRange: { minMonths: 6, maxMonths: 9 },
    heightCmRange: { min: 67, max: 73 },
    weightKgRange: { min: 7, max: 9 },
    stage: 'sitting',
  },
  {
    code: '80',
    label: 'מידה 80 (9-12 חודשים)',
    ageRange: { minMonths: 9, maxMonths: 12 },
    heightCmRange: { min: 72, max: 79 },
    weightKgRange: { min: 8.5, max: 10.5 },
    stage: 'crawling',
  },
  {
    code: '86',
    label: 'מידה 86 (12-18 חודשים)',
    ageRange: { minMonths: 12, maxMonths: 18 },
    heightCmRange: { min: 78, max: 86 },
    weightKgRange: { min: 10, max: 12 },
    stage: 'first_steps',
  },
  {
    code: '92',
    label: 'מידה 92 (18-24 חודשים)',
    ageRange: { minMonths: 18, maxMonths: 24 },
    heightCmRange: { min: 85, max: 92 },
    weightKgRange: { min: 11.5, max: 13.5 },
    stage: 'toddler',
  },
  {
    code: '98',
    label: 'מידה 98 (24-36 חודשים)',
    ageRange: { minMonths: 24, maxMonths: 36 },
    heightCmRange: { min: 91, max: 99 },
    weightKgRange: { min: 13, max: 15.5 },
    stage: 'independent',
  },
];
