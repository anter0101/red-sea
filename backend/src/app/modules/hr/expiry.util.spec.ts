import { classifyExpiry, daysUntil, toDateOnly } from './expiry.util';

describe('expiry util', () => {
  it('counts whole days between dates', () => {
    expect(daysUntil('2026-12-31', '2026-12-21')).toBe(10);
    expect(daysUntil('2026-12-21', '2026-12-21')).toBe(0);
    expect(daysUntil('2026-12-01', '2026-12-21')).toBe(-20);
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
  });

  it('classifies by the window', () => {
    expect(classifyExpiry(-1, 30)).toBe('EXPIRED');
    expect(classifyExpiry(0, 30)).toBe('SOON');
    expect(classifyExpiry(30, 30)).toBe('SOON');
    expect(classifyExpiry(31, 30)).toBeNull();
  });

  it('reads strings and dates', () => {
    expect(toDateOnly('2026-12-31')).toBe('2026-12-31');
    expect(toDateOnly(new Date('2026-12-31T00:00:00Z'))).toBe('2026-12-31');
  });
});
