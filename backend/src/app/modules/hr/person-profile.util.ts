import type { LogKind, PersonLogItemDTO } from './dtos/person-profile.dto';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Newest first; items on the same day keep a stable order by kind then id. */
export function sortLog(items: PersonLogItemDTO[]): PersonLogItemDTO[] {
  return [...items].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.entryId ?? 0) - (a.entryId ?? 0) ||
      a.kind.localeCompare(b.kind),
  );
}

export function totalsOf(items: PersonLogItemDTO[]) {
  const sum = (kind: LogKind) =>
    round2(items.filter((i) => i.kind === kind).reduce((s, i) => s + i.amount, 0));
  const loans = sum('LOAN');
  return {
    totalPaid: sum('PAYMENT'),
    totalDeductions: sum('DEDUCTION'),
    totalLoans: loans,
    loanOutstanding: round2(loans - sum('LOAN_REPAYMENT')),
  };
}
