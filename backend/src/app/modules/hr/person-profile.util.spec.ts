import type { PersonLogItemDTO } from './dtos/person-profile.dto';
import { sortLog, totalsOf } from './person-profile.util';

const item = (over: Partial<PersonLogItemDTO>): PersonLogItemDTO => ({
  kind: 'PAYMENT',
  date: '2026-12-01',
  amount: 0,
  ...over,
});

describe('person profile helpers', () => {
  it('sorts newest first', () => {
    const sorted = sortLog([
      item({ date: '2026-11-30', entryId: 1 }),
      item({ date: '2026-12-02', entryId: 2 }),
      item({ date: '2026-12-02', entryId: 3 }),
    ]);
    expect(sorted.map((i) => i.entryId)).toEqual([3, 2, 1]);
  });

  it('totals payments, deductions, loans and the loan still outstanding', () => {
    const t = totalsOf([
      item({ kind: 'PAYMENT', amount: 4300 }),
      item({ kind: 'PAYMENT', amount: 100.5 }),
      item({ kind: 'DEDUCTION', amount: 200 }),
      item({ kind: 'LOAN', amount: 2000 }),
      item({ kind: 'LOAN_REPAYMENT', amount: 500 }),
      item({ kind: 'WORK_DAY', amount: 0 }),
    ]);
    expect(t).toEqual({
      totalPaid: 4400.5,
      totalDeductions: 200,
      totalLoans: 2000,
      loanOutstanding: 1500,
    });
  });
});
