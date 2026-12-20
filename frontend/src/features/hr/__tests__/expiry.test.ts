import type { ExpiringDocument } from '../types';
import { filterExpiring, urgency } from '../utils/expiry';

const doc = (over: Partial<ExpiringDocument>): ExpiringDocument => ({
  userId: 1,
  name: 'A',
  role: 'DRIVER',
  documentType: 'PERSONALID',
  expiryDate: '2026-12-31',
  daysLeft: 10,
  state: 'SOON',
  ...over,
});

describe('expiry helpers', () => {
  const items = [doc({ userId: 1 }), doc({ userId: 2, state: 'EXPIRED', daysLeft: -3 })];

  it('filters by state', () => {
    expect(filterExpiring(items, 'ALL')).toHaveLength(2);
    expect(filterExpiring(items, 'EXPIRED').map((i) => i.userId)).toEqual([2]);
    expect(filterExpiring(items, 'SOON').map((i) => i.userId)).toEqual([1]);
  });

  it('grades urgency', () => {
    expect(urgency({ state: 'EXPIRED', daysLeft: -1 })).toBe('expired');
    expect(urgency({ state: 'SOON', daysLeft: 7 })).toBe('urgent');
    expect(urgency({ state: 'SOON', daysLeft: 8 })).toBe('soon');
  });
});
