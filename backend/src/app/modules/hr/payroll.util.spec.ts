import { SalaryType } from 'src/core/enums/salary';
import { computePayroll, monthRange } from './payroll.util';

const base = { workDays: 20, commissionTotal: 300 };

describe('computePayroll', () => {
  it('FIXED ignores days and commissions', () => {
    expect(computePayroll({ ...base, salaryType: SalaryType.FIXED, salaryAmount: 5000 })).toEqual({
      base: 5000,
      workDaysPay: 0,
      commissions: 0,
      total: 5000,
    });
  });

  it('MONTHLY adds work days and commissions to the amount', () => {
    const r = computePayroll({
      ...base,
      salaryType: SalaryType.MONTHLY,
      salaryAmount: 4000,
      dailyWorkPrice: 50,
    });
    expect(r).toMatchObject({ base: 4000, workDaysPay: 1000, commissions: 300, total: 5300 });
  });

  it('DAILY pays days, falling back to the amount when no daily price', () => {
    expect(
      computePayroll({ ...base, salaryType: SalaryType.DAILY, dailyWorkPrice: 200 }).total,
    ).toBe(4000);
    expect(computePayroll({ ...base, salaryType: SalaryType.DAILY, salaryAmount: 150 }).total).toBe(
      3000,
    );
  });

  it('COMMISSION and NOLON_PERCENT use the ledgers', () => {
    expect(
      computePayroll({ ...base, salaryType: SalaryType.COMMISSION, dailyWorkPrice: 10 }).total,
    ).toBe(500);
    expect(computePayroll({ ...base, salaryType: SalaryType.NOLON_PERCENT }).total).toBe(300);
  });

  it('flags what it cannot compute', () => {
    expect(
      computePayroll({ ...base, salaryType: SalaryType.HOURLY, salaryAmount: 30 }),
    ).toMatchObject({
      total: 0,
      note: 'HOURLY_NO_HOURS',
    });
    expect(computePayroll({ ...base })).toMatchObject({ total: 0, note: 'NO_SALARY_TYPE' });
  });

  it('rounds to 2 decimals', () => {
    expect(
      computePayroll({
        workDays: 3,
        commissionTotal: 0.105,
        salaryType: SalaryType.COMMISSION,
        dailyWorkPrice: 33.333,
      }).total,
    ).toBe(100.11);
  });
});

describe('monthRange', () => {
  it('returns month bounds', () => {
    expect(monthRange('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(monthRange('2028-02')?.end).toBe('2028-02-29');
    expect(monthRange('2026-12')?.end).toBe('2026-12-31');
  });
  it('rejects bad input', () => {
    expect(monthRange('2026-13')).toBeNull();
    expect(monthRange('26-01')).toBeNull();
  });
});
