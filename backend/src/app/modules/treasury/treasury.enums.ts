export enum VoucherType {
  RECEIPT = 'RECEIPT',
  PAYMENT = 'PAYMENT',
}

/** CHECK is only produced by collecting invoices with a check. */
export enum MoneyMethod {
  CASH = 'CASH',
  BANK = 'BANK',
  CHECK = 'CHECK',
}

export enum CheckDirection {
  RECEIVABLE = 'RECEIVABLE',
  PAYABLE = 'PAYABLE',
}

export enum CheckKind {
  POST_DATED = 'POST_DATED',
  OPEN = 'OPEN',
}

export enum CheckStatus {
  PENDING = 'PENDING',
  SETTLED = 'SETTLED',
}
