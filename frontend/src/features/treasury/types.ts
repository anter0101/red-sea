export type VoucherType = 'RECEIPT' | 'PAYMENT';
export type MoneyMethod = 'CASH' | 'BANK' | 'CHECK';
export type CheckDirection = 'RECEIVABLE' | 'PAYABLE';
export type CheckKind = 'POST_DATED' | 'OPEN';
export type CheckStatus = 'PENDING' | 'SETTLED';

export interface BankAccount {
  id: number;
  bankName: string;
  accountNumber: string;
}

export interface Voucher {
  id: number;
  type: VoucherType;
  number: number;
  method: MoneyMethod;
  date: string;
  amount: number;
  partyName: string;
  purpose: string;
  moneyAccountName: string | null;
  counterAccountName: string | null;
  bankName: string | null;
  accountNumber: string | null;
  transactionId: number | null;
}

export interface Check {
  id: number;
  direction: CheckDirection;
  number: number;
  checkNumber: string;
  kind: CheckKind;
  status: CheckStatus;
  date: string;
  dueDate: string | null;
  amount: number;
  partyName: string;
  purpose: string;
  bankName: string | null;
  accountNumber: string | null;
  counterAccountName: string | null;
  voucherNumber: number | null;
  settledDate: string | null;
}

interface MoneyDocumentBody {
  date: string;
  amount: number;
  partyName: string;
  purpose: string;
  counterAccountId: number;
}

export interface CreateVoucherBody extends MoneyDocumentBody {
  type: VoucherType;
  method: 'CASH' | 'BANK';
  bankAccountId?: number;
}

export interface CheckPaperBody {
  checkNumber: string;
  kind: CheckKind;
  dueDate?: string;
  bankName?: string;
}

export interface CreateCheckBody extends MoneyDocumentBody, CheckPaperBody {
  direction: CheckDirection;
  bankAccountId?: number;
}

export interface SettleCheckBody {
  date: string;
  method: 'CASH' | 'BANK';
  bankAccountId?: number;
}

export interface CollectInvoicesBody {
  invoiceIds: number[];
  method: MoneyMethod;
  date: string;
  bankAccountId?: number;
  check?: CheckPaperBody;
}
