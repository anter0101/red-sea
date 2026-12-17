import { DataSource } from 'typeorm';
import { CheckService } from '../treasury/check.service';
import { TreasuryLedgerService } from '../treasury/treasury-ledger.service';
import { CheckKind, MoneyMethod } from '../treasury/treasury.enums';
import { VoucherService } from '../treasury/voucher.service';
import { InvoiceCollectionService } from './invoice-collection.service';
import { Invoice } from './invoice.entity';

const invoice = (id: number, clientId: number, netAmount: number, voucher?: object) =>
  ({
    id,
    code: String(1000 + id),
    client: { id: clientId, name: 'client' },
    clientName: 'client',
    netAmount,
    voucher,
  }) as unknown as Invoice;

function setup(rows: Invoice[]) {
  const repository = { find: jest.fn().mockResolvedValue(rows), update: jest.fn() };
  const dataSource = {
    transaction: (run: (m: unknown) => unknown) => run({ getRepository: () => repository }),
  };
  const ledger = { clientAccount: jest.fn().mockResolvedValue({ id: 50 }) };
  const vouchers = {
    create: jest.fn().mockResolvedValue({ id: 8, number: 3, amount: 1 }),
  };
  const checks = { create: jest.fn() };
  const service = new InvoiceCollectionService(
    dataSource as unknown as DataSource,
    ledger as unknown as TreasuryLedgerService,
    vouchers as unknown as VoucherService,
    checks as unknown as CheckService,
  );
  return { service, repository, vouchers, checks };
}

const cash = { invoiceIds: [1, 2], method: MoneyMethod.CASH, date: '2026-12-17' };

describe('collecting invoices', () => {
  it('makes one receipt for the total and marks every invoice', async () => {
    const { service, vouchers, repository, checks } = setup([
      invoice(1, 4, 38967.81),
      invoice(2, 4, 24477.95),
    ]);
    await service.collect(cash);
    expect(vouchers.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        type: 'RECEIPT',
        amount: 63445.76,
        partyName: 'client',
        purpose: 'تحصيل فواتير 1001، 1002',
        counterAccount: { id: 50 },
      }),
      undefined,
    );
    expect(repository.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ voucher: { id: 8 } }),
    );
    expect(checks.create).not.toHaveBeenCalled();
  });

  it('also records the check when collected by check', async () => {
    const { service, checks } = setup([invoice(1, 4, 10)]);
    await service.collect({
      ...cash,
      invoiceIds: [1],
      method: MoneyMethod.CHECK,
      check: { checkNumber: '9', kind: CheckKind.OPEN, bankName: 'CIB' },
    });
    expect(checks.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ direction: 'RECEIVABLE', amount: 10, checkNumber: '9' }),
      undefined,
    );
  });

  it.each([
    ['already collected', [invoice(1, 4, 10, { id: 1 }), invoice(2, 4, 10)], 'متحصلة بالفعل'],
    ['of two clients', [invoice(1, 4, 10), invoice(2, 5, 10)], 'نفس العميل'],
    ['missing', [invoice(1, 4, 10)], 'مش موجودة'],
  ])('refuses invoices that are %s', async (_, rows, message) => {
    const { service, vouchers } = setup(rows);
    await expect(service.collect(cash)).rejects.toThrow(message);
    expect(vouchers.create).not.toHaveBeenCalled();
  });

  it('refuses a check collection without the check', async () => {
    const { service } = setup([]);
    await expect(service.collect({ ...cash, method: MoneyMethod.CHECK })).rejects.toThrow(
      'بيانات الشيك',
    );
  });
});
