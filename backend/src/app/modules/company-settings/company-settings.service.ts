import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompanySettings } from './company-settings.entity';
import { UpdateCompanySettingsDTO } from './dtos/update-company-settings.dto';
import { findSettingsForUpdate, isInvoiceNumberLocked } from './invoice-serial';

export const DEFAULT_COMPANY_SETTINGS = {
  name: 'البحر الاحمر لتجارة الاسمنت',
  taxCard: '758-003-633',
  commercialRegister: '220842',
};

export interface CompanySettingsView {
  id: number;
  name: string;
  taxCard: string;
  commercialRegister: string;
  invoiceStartNumber: number | null;
  invoiceNextNumber: number | null;
  invoiceNumberLocked: boolean;
}

@Injectable()
export class CompanySettingsService {
  constructor(
    @InjectRepository(CompanySettings)
    private readonly repository: Repository<CompanySettings>,
  ) {}

  async get(): Promise<CompanySettingsView> {
    const existing = await this.findRow();
    if (existing) return toView(existing);
    const created = await this.repository.save(this.repository.create(DEFAULT_COMPANY_SETTINGS));
    return toView(created);
  }

  async update(dto: UpdateCompanySettingsDTO, updater?: string): Promise<CompanySettingsView> {
    // Locked like invoice issue, so the start number cannot move under an invoice being saved.
    return this.repository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(CompanySettings);
      const row =
        (await findSettingsForUpdate(manager)) ?? repository.create(DEFAULT_COMPANY_SETTINGS);
      row.name = dto.name.trim();
      row.taxCard = dto.taxCard.trim();
      row.commercialRegister = dto.commercialRegister.trim();
      applyStartNumber(row, dto.invoiceStartNumber);
      row.updatedAt = new Date();
      if (updater) row.updatedBy = updater;
      return toView(await repository.save(row));
    });
  }

  private async findRow(): Promise<CompanySettings | null> {
    const [row] = await this.repository.find({ order: { id: 'ASC' }, take: 1 });
    return row ?? null;
  }
}

function applyStartNumber(row: CompanySettings, startNumber?: number): void {
  if (startNumber == null || startNumber === row.invoiceStartNumber) return;
  if (isInvoiceNumberLocked(row)) {
    throw new BadRequestException('مينفعش تغير رقم البداية بعد إصدار فواتير بيه.');
  }
  row.invoiceStartNumber = startNumber;
  row.invoiceNextNumber = startNumber;
}

function toView(row: CompanySettings): CompanySettingsView {
  return {
    id: row.id,
    name: row.name,
    taxCard: row.taxCard,
    commercialRegister: row.commercialRegister,
    invoiceStartNumber: row.invoiceStartNumber ?? null,
    invoiceNextNumber: row.invoiceNextNumber ?? null,
    invoiceNumberLocked: isInvoiceNumberLocked(row),
  };
}
