import type { LogKind, PersonLogItem } from '../types';

export const LOG_KINDS: readonly LogKind[] = [
  'PAYMENT',
  'DEDUCTION',
  'LOAN',
  'LOAN_REPAYMENT',
  'COMMISSION',
  'WORK_DAY',
];

export type LogFilter = 'ALL' | LogKind;

export function filterLog(items: readonly PersonLogItem[], filter: LogFilter, month: string) {
  return items.filter(
    (i) => (filter === 'ALL' || i.kind === filter) && (month === '' || i.month === month),
  );
}

/** Months that have at least one entry, newest first (loans are dated, not month-bound). */
export function logMonths(items: readonly PersonLogItem[]): string[] {
  return [...new Set(items.map((i) => i.month).filter((m): m is string => !!m))].sort().reverse();
}
