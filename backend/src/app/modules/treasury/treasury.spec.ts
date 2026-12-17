import { Account } from '../account/account.entity';
import { AccountSystemKey } from '../account/account-system-keys';
import { TransactionService } from '../transaction/transaction.service';
import { Transaction } from '../transaction/transaction.entity';
import { BankAccountService } from './bank-account.service';
import { Check } from './check.entity';
import { CheckService } from './check.service';
import { TreasuryLedgerService } from './treasury-ledger.service';
import { CheckDirection, CheckKind, CheckStatus, MoneyMethod, VoucherType } from './treasury.enums';
import { VoucherService } from './voucher.service';

const account = (id: number, name: string) => ({ id, name }) as Account;
const treasury = account(1, 'treasury');
const notesReceivable = account(2, 'notes receivable');
const notesPayable = account(3, 'notes payable');
const bankLeaf = account(4, 'bank');
const other = account(5, 'other');

const system = {
  [AccountSystemKey.TREASURY]: treasury,
  [AccountSystemKey.NOTES_RECEIVABLE]: notesReceivable,
  [AccountSystemKey.NOTES_PAYABLE]: notesPayable,
} as Record<string, Account>;

function setup(stored?: Partial<Check>) {
  const rows = {
    save: jest.fn((row: object) => Promise.resolve({ id: 9, ...row })),
    create: jest.fn((row: object) => row),
    update: jest.fn(),
    findOne: jest.fn(() => Promise.resolve(stored ?? null)),
  };
  const manager = { getRepository: () => rows, query: jest.fn() };
  const ledger = {
    nextNumber: jest.fn().mockResolvedValue(12),
    post: jest.fn().mockResolvedValue({ id: 77 }),
    leaf: jest.fn().mockResolvedValue(other),
    systemAccount: jest.fn((_: unknown, key: string) => Promise.resolve(system[key])),
  };
  const banks = {
    require: jest.fn((_: unknown, id?: number) =>
      id ? Promise.resolve({ id, account: bankLeaf }) : Promise.reject(new Error('no bank')),
    ),
  };
  const repository = {
    manager: { transaction: (run: (m: unknown) => unknown) => run(manager) },
  };
  const vouchers = new VoucherService(
    repository as never,
    ledger as unknown as TreasuryLedgerService,
    banks as unknown as BankAccountService,
  );
  const checks = new CheckService(
    repository as never,
    ledger as unknown as TreasuryLedgerService,
    banks as unknown as BankAccountService,
    vouchers,
  );
  const posted = () => {
    const [, entry] = ledger.post.mock.calls[0] as [
      unknown,
      { debit: Account; credit: Account; amount: number; key: string },
    ];
    return [entry.debit.name, entry.credit.name, entry.amount];
  };
  return { vouchers, checks, ledger, rows, posted };
}

const money = {
  date: '2026-12-17',
  amount: 500,
  partyName: 'name',
  purpose: 'purpose',
  counterAccountId: 5,
};

describe('vouchers', () => {
  it.each([
    [VoucherType.RECEIPT, MoneyMethod.CASH, ['treasury', 'other']],
    [VoucherType.RECEIPT, MoneyMethod.BANK, ['bank', 'other']],
    [VoucherType.PAYMENT, MoneyMethod.CASH, ['other', 'treasury']],
    [VoucherType.PAYMENT, MoneyMethod.BANK, ['other', 'bank']],
  ])('posts a %s by %s', async (type, method, [debit, credit]) => {
    const { vouchers, ledger, posted } = setup();
    const view = await vouchers.issue({
      ...money,
      type,
      method: method as never,
      bankAccountId: 1,
    });
    expect(posted()).toEqual([debit, credit, 500]);
    expect(view.number).toBe(12);
    expect(ledger.nextNumber).toHaveBeenCalledWith(expect.anything(), `${type}_VOUCHER`);
  });

  it('needs a bank account for a bank voucher', async () => {
    const { vouchers, ledger } = setup();
    await expect(
      vouchers.issue({ ...money, type: VoucherType.RECEIPT, method: MoneyMethod.BANK }),
    ).rejects.toThrow('no bank');
    expect(ledger.post).not.toHaveBeenCalled();
  });
});

describe('checks entered by hand', () => {
  const check = { ...money, checkNumber: 'A1', kind: CheckKind.OPEN };

  it.each([
    [CheckDirection.RECEIVABLE, ['notes receivable', 'other']],
    [CheckDirection.PAYABLE, ['other', 'notes payable']],
  ])('posts a %s check', async (direction, [debit, credit]) => {
    const { checks, posted } = setup();
    await checks.register({ ...check, direction, bankName: 'CIB', bankAccountId: 1 });
    expect(posted()).toEqual([debit, credit, 500]);
  });

  it('needs a due date when post-dated', async () => {
    const { checks, ledger } = setup();
    await expect(
      checks.register({
        ...check,
        kind: CheckKind.POST_DATED,
        direction: CheckDirection.RECEIVABLE,
        bankName: 'CIB',
      }),
    ).rejects.toThrow('تاريخ استحقاق');
    expect(ledger.nextNumber).not.toHaveBeenCalled();
  });

  it('needs the drawn-on bank when received', async () => {
    const { checks } = setup();
    await expect(
      checks.register({ ...check, direction: CheckDirection.RECEIVABLE }),
    ).rejects.toThrow('المسحوب عليه');
  });
});

describe('settling a check', () => {
  const stored = (overrides: Partial<Check>): Partial<Check> => ({
    id: 3,
    number: 1,
    amount: 250,
    status: CheckStatus.PENDING,
    direction: CheckDirection.RECEIVABLE,
    kind: CheckKind.OPEN,
    ...overrides,
  });
  const body = { date: '2026-12-18', method: MoneyMethod.CASH as const };

  it('collects an open check in cash', async () => {
    const { checks, posted, rows } = setup(stored({}));
    const view = await checks.settle(3, body);
    expect(posted()).toEqual(['treasury', 'notes receivable', 250]);
    expect(view.status).toBe(CheckStatus.SETTLED);
    expect(rows.update).toHaveBeenCalledWith(
      3,
      expect.objectContaining({ status: CheckStatus.SETTLED, settlementTransaction: { id: 77 } }),
    );
  });

  it('pays an issued check from its own bank', async () => {
    const bankAccount = { account: bankLeaf } as Check['bankAccount'];
    const { checks, posted } = setup(stored({ direction: CheckDirection.PAYABLE, bankAccount }));
    await checks.settle(3, body);
    expect(posted()).toEqual(['notes payable', 'bank', 250]);
  });

  it.each([
    ['already settled', stored({ status: CheckStatus.SETTLED })],
    ['post-dated in cash', stored({ kind: CheckKind.POST_DATED })],
    ['unknown', undefined],
  ])('rejects a check that is %s', async (_, row) => {
    const { checks, ledger } = setup(row);
    await expect(checks.settle(3, body)).rejects.toThrow();
    expect(ledger.post).not.toHaveBeenCalled();
  });
});

describe('journal entry', () => {
  const save = jest.fn((transaction: Transaction) => Promise.resolve(transaction));
  const ledger = new TreasuryLedgerService({} as never, { save } as unknown as TransactionService);
  const manager = { query: jest.fn() } as never;
  const entry = {
    debit: treasury,
    credit: other,
    amount: 10,
    date: '2026-12-17',
    description: 'd',
    key: 'voucher:1',
  };

  it('is posted with two balanced lines', async () => {
    const transaction = await ledger.post(manager, entry);
    expect(transaction.status).toBe('POSTED');
    expect(transaction.idempotencyKey).toBe('voucher:1');
    expect(transaction.transactionLines!.map((line) => [line.entryType, line.amount])).toEqual([
      ['DEBIT', 10],
      ['CREDIT', 10],
    ]);
  });

  it('refuses the same account on both sides', async () => {
    await expect(ledger.post(manager, { ...entry, credit: treasury })).rejects.toThrow();
  });
});
