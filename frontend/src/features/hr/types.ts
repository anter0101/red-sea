export interface HrUser {
  id: number;
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  roleId?: number | null;
  branchId?: number | null;
  status?: string;
  activated?: boolean;
  createdAt?: string;
}

export type HrProfile = 'NONE' | 'EMPLOYEE' | 'DRIVER' | 'DRIVER_ASSISTANT';

export interface HrUserForm {
  profile: HrProfile;
  licenseNumber: string;
  licenseExpiryDate: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  roleId?: number;
  /** Branch the person works in; undefined = no branch. */
  branchId?: number;
  status: 'AVAILABLE' | 'UNAVAILABLE';
}

export type HrUserPayload = Partial<
  Omit<HrUserForm, 'password' | 'branchId' | 'profile' | 'licenseNumber' | 'licenseExpiryDate'>
> & {
  profile?: Exclude<HrProfile, 'NONE'>;
  licenseNumber?: string;
  licenseExpiryDate?: string;
  branchId?: number | null;
  password?: string;
  username?: string;
  activated?: boolean;
};

export interface ExpiringDocument {
  userId: number;
  name: string;
  email?: string;
  role: string;
  /** PERSONALID, DRIVERLICENSE, INSURANCE, ... or DRIVER_LICENSE. */
  documentType: string;
  /** `YYYY-MM-DD`. */
  expiryDate: string;
  /** Negative when already expired. */
  daysLeft: number;
  state: 'EXPIRED' | 'SOON';
}

export interface ExpiringDocuments {
  items: ExpiringDocument[];
  expired: number;
  soon: number;
  windowDays: number;
}

export interface PayrollRow {
  userId: number;
  name: string;
  branchId?: number;
  salaryType?: string;
  workDays: number;
  base: number;
  workDaysPay: number;
  commissions: number;
  total: number;
  deductions: number;
  net: number;
  paid: number;
  loanRepaid: number;
  remaining: number;
  payStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  loanOutstanding: number;
  note?: 'NO_SALARY_TYPE' | 'HOURLY_NO_HOURS';
}

export interface Payroll {
  month: string;
  rows: PayrollRow[];
  grandTotal: number;
}

export interface SalaryPayload {
  userId: number;
  salaryType: string;
  salaryAmount?: number;
  dailyWorkPrice?: number;
}

export type LogKind =
  | 'PAYMENT'
  | 'DEDUCTION'
  | 'LOAN_REPAYMENT'
  | 'LOAN'
  | 'WORK_DAY'
  | 'COMMISSION';

export interface PersonLogItem {
  kind: LogKind;
  date: string;
  month?: string;
  amount: number;
  note?: string;
  transactionCode?: string;
  transactionId?: number;
  entryId?: number;
}

export interface PersonProfile {
  id: number;
  name: string;
  email?: string;
  role: string;
  status?: string;
  branchId?: number;
  branchName?: string;
  salaryType?: string;
  salaryAmount?: number;
  dailyWorkPrice?: number;
  loanOutstanding: number;
  totalPaid: number;
  totalLoans: number;
  totalDeductions: number;
  log: PersonLogItem[];
}
