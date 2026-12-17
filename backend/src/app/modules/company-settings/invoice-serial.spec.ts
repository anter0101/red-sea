import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CompanySettingsService } from './company-settings.service';
import { allocateInvoiceNumber } from './invoice-serial';

const header = { name: 'Red Sea', taxCard: '758', commercialRegister: '220' };

function fakes(row: Record<string, unknown> | null) {
  const repository = {
    find: jest.fn().mockResolvedValue(row ? [row] : []),
    update: jest.fn(),
    create: jest.fn((value: object) => ({ id: 1, ...value })),
    save: jest.fn((value: object) => Promise.resolve(value)),
    manager: {} as { transaction: jest.Mock },
  };
  const manager = { getRepository: () => repository } as unknown as EntityManager;
  repository.manager.transaction = jest.fn((work: (m: EntityManager) => unknown) => work(manager));
  const service = new CompanySettingsService(repository as never);
  return { repository, manager, service };
}

describe('allocateInvoiceNumber', () => {
  it('locks the settings row, returns the number and advances it', async () => {
    const { repository, manager } = fakes({ id: 7, invoiceNextNumber: 1001 });

    await expect(allocateInvoiceNumber(manager)).resolves.toBe('1001');
    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
    expect(repository.update).toHaveBeenCalledWith(7, { invoiceNextNumber: 1002 });
  });

  it.each([
    ['there is no settings row', null],
    ['no starting number is set', { id: 1, invoiceNextNumber: null }],
  ])('refuses when %s', async (_label, row) => {
    const { repository, manager } = fakes(row);

    await expect(allocateInvoiceNumber(manager)).rejects.toThrow(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });
});

describe('CompanySettingsService invoice start number', () => {
  it.each([
    ['never set', null, null],
    ['set but unused', 500, 500],
  ])('accepts a start number when %s', async (_label, start, next) => {
    const { service } = fakes({ id: 1, invoiceStartNumber: start, invoiceNextNumber: next });

    await expect(service.update({ ...header, invoiceStartNumber: 1001 })).resolves.toMatchObject({
      invoiceStartNumber: 1001,
      invoiceNextNumber: 1001,
      invoiceNumberLocked: false,
    });
  });

  it('refuses a different start number once one was used', async () => {
    const { service, repository } = fakes({
      id: 1,
      invoiceStartNumber: 1001,
      invoiceNextNumber: 1002,
    });

    await expect(service.update({ ...header, invoiceStartNumber: 2000 })).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it.each([
    ['the same number', 1001],
    ['no number', undefined],
  ])('keeps the serial when saving %s after use', async (_label, invoiceStartNumber) => {
    const { service } = fakes({ id: 1, invoiceStartNumber: 1001, invoiceNextNumber: 1005 });

    await expect(service.update({ ...header, invoiceStartNumber })).resolves.toMatchObject({
      invoiceStartNumber: 1001,
      invoiceNextNumber: 1005,
      invoiceNumberLocked: true,
    });
  });
});
