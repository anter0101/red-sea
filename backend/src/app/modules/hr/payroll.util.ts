import { SalaryType } from 'src/core/enums/salary';

export interface PayrollInput {
  salaryType?: SalaryType | null;
  salaryAmount?: number | null;
  dailyWorkPrice?: number | null;
  workDays: number;
  commissionTotal: number;
}

export interface PayrollLine {
  base: number;
  workDaysPay: number;
  commissions: number;
  total: number;
  /** Set when the amount cannot be fully computed from the data we hold. */
  note?: 'NO_SALARY_TYPE' | 'HOURLY_NO_HOURS';
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Monthly pay from a salary setup and the month's ledgers:
 * FIXED = amount; MONTHLY = amount + work days × daily price + commissions;
 * DAILY = work days × (daily price, else amount); COMMISSION = work days × daily price + commissions;
 * NOLON_PERCENT = recorded commissions; HOURLY needs hours we do not record, so it is 0 with a note.
 */
export function computePayroll(input: PayrollInput): PayrollLine {
  const amount = Number(input.salaryAmount ?? 0);
  const daily = Number(input.dailyWorkPrice ?? 0);
  const days = input.workDays;
  const commissions = round2(input.commissionTotal);

  let base = 0;
  let workDaysPay = 0;
  let note: PayrollLine['note'];
  let useCommissions = true;

  switch (input.salaryType) {
    case SalaryType.FIXED:
      base = amount;
      useCommissions = false;
      break;
    case SalaryType.MONTHLY:
      base = amount;
      workDaysPay = days * daily;
      break;
    case SalaryType.DAILY:
      workDaysPay = days * (daily || amount);
      useCommissions = false;
      break;
    case SalaryType.COMMISSION:
      workDaysPay = days * daily;
      break;
    case SalaryType.NOLON_PERCENT:
      break;
    case SalaryType.HOURLY:
      note = 'HOURLY_NO_HOURS';
      useCommissions = false;
      break;
    default:
      note = 'NO_SALARY_TYPE';
      useCommissions = false;
  }

  const c = useCommissions ? commissions : 0;
  return {
    base: round2(base),
    workDaysPay: round2(workDaysPay),
    commissions: c,
    total: round2(base + workDaysPay + c),
    ...(note ? { note } : {}),
  };
}

/** `YYYY-MM` → first and last day (`YYYY-MM-DD`); null when malformed. */
export function monthRange(month: string): { start: string; end: string } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!m) return null;
  const year = Number(m[1]);
  const mon = Number(m[2]);
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, '0')}` };
}

export type PayStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface Settlement {
  /** Pay after deductions. */
  net: number;
  /** Still to settle: net − cash paid − loan repaid. Never below 0. */
  remaining: number;
  status: PayStatus;
}

/** What is left to pay for a month, given the gross pay and what was already settled. */
export function settle(input: {
  total: number;
  deductions: number;
  paid: number;
  loanRepaid: number;
}): Settlement {
  const net = round2(Math.max(0, input.total - input.deductions));
  const settled = round2(input.paid + input.loanRepaid);
  const remaining = round2(Math.max(0, net - settled));
  let status: PayStatus = 'UNPAID';
  if (net > 0 && remaining < 0.005) status = 'PAID';
  else if (settled > 0) status = 'PARTIAL';
  return { net, remaining, status };
}
