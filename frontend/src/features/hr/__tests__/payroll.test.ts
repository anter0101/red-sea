import type { PayrollRow } from '../types';
import { currentMonth, payrollToCsv } from '../utils/payroll';

const row: PayrollRow = {
  userId: 1,
  name: 'Ali "Abu" Omar',
  salaryType: 'MONTHLY',
  workDays: 20,
  base: 4000,
  workDaysPay: 1000,
  commissions: 300,
  total: 5300,
  deductions: 100,
  net: 5200,
  paid: 1000,
  loanRepaid: 200,
  remaining: 4000,
  payStatus: 'PARTIAL',
  loanOutstanding: 800,
};

describe('payroll helpers', () => {
  it('formats the month', () => {
    expect(currentMonth(new Date(2026, 0, 5))).toBe('2026-01');
    expect(currentMonth(new Date(2026, 11, 31))).toBe('2026-12');
  });

  it('builds a CSV with quotes escaped', () => {
    const csv = payrollToCsv([row], ['Name', 'Type']);
    expect(csv.split('\r\n')[0]).toBe('"Name","Type"');
    expect(csv.split('\r\n')[1]).toBe(
      '"Ali ""Abu"" Omar","MONTHLY","20","4000","1000","300","5300","100","5200","1000","200","4000","PARTIAL","800"',
    );
  });
});
