import { BadRequestException } from '@nestjs/common';
import { EntryType } from '../transaction-line/transaction-line.entity';
import { PayrollEntryType } from './payroll-entry.entity';
import { PayrollPaymentsService } from './payroll-payments.service';

const treasury = { id: 1, name: 'الخزينه' };
const salaryAcc = { id: 2, name: 'Ali' };
const loanAcc = { id: 3, name: 'Ali' };
const user = { id: 7, firstName: 'Ali', lastName: '' };

function build(row: Record<string, unknown>) {
  const saved: Array<{ entity: string; data: Record<string, unknown> }> = [];
  const manager = {
    getRepository: (entity: { name: string }) => ({
      findOne: jest.fn().mockImplementation(() => (entity.name === 'Account' ? treasury : user)),
      save: jest.fn().mockImplementation((data: Record<string, unknown>) => {
        saved.push({ entity: entity.name, data });
        return Promise.resolve({ id: 100, ...data });
      }),
    }),
  };
  const dataSource = { transaction: (fn: (m: unknown) => unknown) => fn(manager) };
  const payroll = { run: jest.fn().mockResolvedValue({ rows: [row] }) };
  const accounts = {
    checkAvailableBalance: jest.fn().mockResolvedValue(true),
    createPersonSubAccounts: jest
      .fn()
      .mockImplementation((_n: string, parents: string[]) =>
        Promise.resolve([parents[0] === 'رواتب' ? salaryAcc : loanAcc]),
      ),
  };
  const posted: Array<{
    lines: Array<{ account: unknown; entryType: EntryType; amount: number }>;
  }> = [];
  const transactions = {
    save: jest.fn().mockImplementation((tx: { transactionLines: never[] }) => {
      posted.push({ lines: tx.transactionLines });
      return Promise.resolve({ id: 55 });
    }),
  };
  const entries = { manager, findOne: jest.fn(), save: jest.fn(), find: jest.fn() };
  const service = new PayrollPaymentsService(
    dataSource as never,
    payroll as never,
    accounts as never,
    transactions as never,
    entries as never,
  );
  return { service, accounts, posted, saved, entries };
}

const month = '2026-12';

describe('PayrollPaymentsService', () => {
  it('pays salary: debit the person salary account, credit the treasury', async () => {
    const { service, posted, saved } = build({ remaining: 1000, loanOutstanding: 0 });
    await service.pay({ userId: 7, month, amount: 400 }, 'admin');

    expect(posted[0].lines.map((l) => [l.account, l.entryType, l.amount])).toEqual([
      [salaryAcc, EntryType.DEBIT, 400],
      [treasury, EntryType.CREDIT, 400],
    ]);
    expect(saved[0].data).toMatchObject({
      type: PayrollEntryType.PAYMENT,
      transactionId: 55,
      month,
    });
  });

  it('refuses to pay more than is owed or more than the treasury holds', async () => {
    const owed = build({ remaining: 100, loanOutstanding: 0 });
    await expect(owed.service.pay({ userId: 7, month, amount: 101 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    const broke = build({ remaining: 100, loanOutstanding: 0 });
    broke.accounts.checkAvailableBalance.mockResolvedValue(false);
    await expect(broke.service.pay({ userId: 7, month, amount: 50 })).rejects.toThrow(
      'Treasury balance is not enough',
    );
    expect(broke.posted).toHaveLength(0);
  });

  it('settles a loan from pay: debit salary, credit loan account; capped by the outstanding loan', async () => {
    const { service, posted } = build({ remaining: 1000, loanOutstanding: 300 });
    await service.repayLoan({ userId: 7, month, amount: 300 });
    expect(posted[0].lines.map((l) => [l.account, l.entryType])).toEqual([
      [salaryAcc, EntryType.DEBIT],
      [loanAcc, EntryType.CREDIT],
    ]);
    await expect(service.repayLoan({ userId: 7, month, amount: 301 })).rejects.toThrow(
      'loan still outstanding',
    );
  });

  it('gives a loan: debit the loan account, credit the treasury', async () => {
    const { service, posted, saved } = build({ remaining: 0, loanOutstanding: 0 });
    await service.grantLoan({ userId: 7, amount: 2000, loanDate: '2026-12-21' });
    expect(posted[0].lines.map((l) => [l.account, l.entryType])).toEqual([
      [loanAcc, EntryType.DEBIT],
      [treasury, EntryType.CREDIT],
    ]);
    expect(saved[0]).toMatchObject({
      entity: 'SalaryLoan',
      data: { amount: 2000, transactionId: 55 },
    });
  });

  it('a deduction moves no money', async () => {
    const { service, posted, saved } = build({ remaining: 500, loanOutstanding: 0 });
    await service.deduct({ userId: 7, month, amount: 50, note: 'late' });
    expect(posted).toHaveLength(0);
    expect(saved[0].data).toMatchObject({ type: PayrollEntryType.DEDUCTION, transactionId: null });
  });
});
