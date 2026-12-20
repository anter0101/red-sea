import type { ExpiringDocument } from '../types';

export const EXPIRY_WINDOWS = [30, 60, 90] as const;

/** Document types the API can send; anything else falls back to the raw value. */
export const KNOWN_DOCUMENT_TYPES = [
  'PERSONALID',
  'DRIVERLICENSE',
  'DRIVER_LICENSE',
  'INSURANCE',
  'MEDICALINSURANCE',
  'CREMINALRECORD',
  'SECURITYCLEARANCE',
  'MILITITARYSTATUS',
] as const;

export type ExpiryFilter = 'ALL' | 'EXPIRED' | 'SOON';

export function filterExpiring(items: readonly ExpiringDocument[], filter: ExpiryFilter) {
  return filter === 'ALL' ? [...items] : items.filter((item) => item.state === filter);
}

/** Within a week counts as urgent; used to colour the badge. */
export const URGENT_DAYS = 7;

export function urgency(
  item: Pick<ExpiringDocument, 'state' | 'daysLeft'>,
): 'expired' | 'urgent' | 'soon' {
  if (item.state === 'EXPIRED') return 'expired';
  return item.daysLeft <= URGENT_DAYS ? 'urgent' : 'soon';
}
