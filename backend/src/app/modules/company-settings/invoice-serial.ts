import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CompanySettings } from './company-settings.entity';

export async function findSettingsForUpdate(
  manager: EntityManager,
): Promise<CompanySettings | null> {
  const [row] = await manager.getRepository(CompanySettings).find({
    order: { id: 'ASC' },
    take: 1,
    lock: { mode: 'pessimistic_write' },
  });
  return row ?? null;
}

/**
 * Takes the next tax serial number. Call it inside the transaction that saves the invoice:
 * the row lock makes other issues wait, and a rollback returns the number.
 */
export async function allocateInvoiceNumber(manager: EntityManager): Promise<string> {
  const settings = await findSettingsForUpdate(manager);
  const number = settings?.invoiceNextNumber;
  if (!settings || number == null) {
    throw new BadRequestException('حدد رقم بداية الفواتير في إعدادات الشركة الأول.');
  }
  await manager
    .getRepository(CompanySettings)
    .update(settings.id, { invoiceNextNumber: number + 1 });
  return String(number);
}

export function isInvoiceNumberLocked(
  settings: Pick<CompanySettings, 'invoiceStartNumber' | 'invoiceNextNumber'>,
): boolean {
  const { invoiceStartNumber: start, invoiceNextNumber: next } = settings;
  return start != null && next != null && next > start;
}
