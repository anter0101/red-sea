export type ExpiryState = 'EXPIRED' | 'SOON';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** `YYYY-MM-DD` of a date column value (the driver may return a string or a Date). */
export function toDateOnly(value: string | Date): string {
  return typeof value === 'string' ? value.slice(0, 10) : value.toISOString().slice(0, 10);
}

/** Whole days from `today` to `expiry` (negative when already past). Both are `YYYY-MM-DD`. */
export function daysUntil(expiry: string, today: string): number {
  return Math.round(
    (Date.parse(`${expiry}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / MS_PER_DAY,
  );
}

/**
 * `null` when the document is still valid beyond the window.
 * Expiring today counts as SOON (0 days left); EXPIRED means it already lapsed.
 */
export function classifyExpiry(daysLeft: number, windowDays: number): ExpiryState | null {
  if (daysLeft < 0) return 'EXPIRED';
  return daysLeft <= windowDays ? 'SOON' : null;
}
