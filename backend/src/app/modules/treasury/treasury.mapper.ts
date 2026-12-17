import { Check } from './check.entity';
import { Voucher } from './voucher.entity';

export function toVoucherView(row: Voucher) {
  return {
    id: row.id,
    type: row.type,
    number: row.number,
    method: row.method,
    date: row.date,
    amount: Number(row.amount),
    partyName: row.partyName,
    purpose: row.purpose,
    moneyAccountName: row.moneyAccount?.name ?? null,
    counterAccountName: row.counterAccount?.name ?? null,
    bankName: row.bankAccount?.bankName ?? null,
    accountNumber: row.bankAccount?.accountNumber ?? null,
    transactionId: row.transaction?.id ?? null,
  };
}

export function toCheckView(row: Check) {
  return {
    id: row.id,
    direction: row.direction,
    number: row.number,
    checkNumber: row.checkNumber,
    kind: row.kind,
    status: row.status,
    date: row.date,
    dueDate: row.dueDate ?? null,
    amount: Number(row.amount),
    partyName: row.partyName,
    purpose: row.purpose,
    bankName: row.bankName ?? row.bankAccount?.bankName ?? null,
    accountNumber: row.bankAccount?.accountNumber ?? null,
    counterAccountName: row.counterAccount?.name ?? null,
    voucherNumber: row.voucher?.number ?? null,
    settledDate: row.settledDate ?? null,
  };
}

export type VoucherView = ReturnType<typeof toVoucherView>;
export type CheckView = ReturnType<typeof toCheckView>;
