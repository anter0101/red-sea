import type { PayrollRow } from '../types';

export const currentMonth = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;

/** CSV text of the sheet (UTF-8; prepend a BOM when saving so Excel reads Arabic). */
export function payrollToCsv(rows: readonly PayrollRow[], headers: readonly string[]): string {
  const lines = [headers.map(cell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.name,
        r.salaryType ?? '',
        r.workDays,
        r.base,
        r.workDaysPay,
        r.commissions,
        r.total,
        r.deductions,
        r.net,
        r.paid,
        r.loanRepaid,
        r.remaining,
        r.payStatus,
        r.loanOutstanding,
      ]
        .map(cell)
        .join(','),
    );
  }
  return lines.join('\r\n');
}
