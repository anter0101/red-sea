import type { PersonLogItem } from '../types';
import { filterLog, logMonths } from '../utils/person-log';

const item = (over: Partial<PersonLogItem>): PersonLogItem => ({
  kind: 'PAYMENT',
  date: '2026-12-01',
  month: '2026-12',
  amount: 100,
  ...over,
});

const items = [
  item({ entryId: 1 }),
  item({ entryId: 2, kind: 'DEDUCTION', month: '2026-11' }),
  item({ entryId: 3, kind: 'LOAN', month: undefined }),
];

describe('person log helpers', () => {
  it('filters by kind and month', () => {
    expect(filterLog(items, 'ALL', '')).toHaveLength(3);
    expect(filterLog(items, 'DEDUCTION', '').map((i) => i.entryId)).toEqual([2]);
    expect(filterLog(items, 'ALL', '2026-12').map((i) => i.entryId)).toEqual([1]);
  });

  it('lists months newest first without gaps', () => {
    expect(logMonths(items)).toEqual(['2026-12', '2026-11']);
  });
});
