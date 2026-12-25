import 'server-only';
import { ShilavApiError, type ShilavErrorCode } from './shilavApi';

const MESSAGES: Record<ShilavErrorCode, string> = {
  blocked: 'חנות שילב חסמה את הבקשה מהשרת. נדרשת גישה מוסדרת ל-API.',
  rate_limited: 'חנות שילב מבקשת להאט. אפשר לנסות שוב בעוד דקה.',
  not_found: 'המוצר כבר לא מופיע באתר שילב.',
  unavailable: 'לא הצלחנו להתחבר לחנות שילב.',
  invalid: 'התקבלה תשובה לא צפויה מחנות שילב.',
};

const STATUS: Record<ShilavErrorCode, number> = {
  blocked: 502,
  rate_limited: 503,
  not_found: 404,
  unavailable: 502,
  invalid: 502,
};

/** Hebrew message and HTTP status for a failed store read. */
export function describeError(error: unknown): { message: string; status: number } {
  const code = error instanceof ShilavApiError ? error.code : 'unavailable';
  console.error('[shilav]', code, error);
  return { message: MESSAGES[code], status: STATUS[code] };
}
