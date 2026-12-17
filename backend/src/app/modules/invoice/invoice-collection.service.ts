import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { CheckService } from '../treasury/check.service';
import { TreasuryLedgerService } from '../treasury/treasury-ledger.service';
import { CheckDirection, MoneyMethod, VoucherType } from '../treasury/treasury.enums';
import { toVoucherView, VoucherView } from '../treasury/treasury.mapper';
import { VoucherService } from '../treasury/voucher.service';
import { CollectInvoicesDTO } from './dtos/collect-invoices.dto';
import { roundMoney } from './invoice-calculator';
import { Invoice } from './invoice.entity';

/** Collects whole invoices of one client into one receipt voucher. */
@Injectable()
export class InvoiceCollectionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ledger: TreasuryLedgerService,
    private readonly vouchers: VoucherService,
    private readonly checks: CheckService,
  ) {}

  async collect(dto: CollectInvoicesDTO, creator?: string): Promise<VoucherView> {
    if (dto.method === MoneyMethod.CHECK && !dto.check) {
      throw new BadRequestException('اكتب بيانات الشيك.');
    }
    const ids = [...new Set(dto.invoiceIds)];
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Invoice);
      // Locked first so two collections of the same invoice cannot both pass the check below.
      await repository.find({
        where: { id: In(ids) },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const invoices = await repository.find({
        where: { id: In(ids) },
        relations: ['client', 'voucher'],
        order: { id: 'ASC' },
      });
      if (invoices.length !== ids.length) {
        throw new BadRequestException('فيه فاتورة مش موجودة.');
      }
      const collected = invoices.filter((invoice) => invoice.voucher);
      if (collected.length) {
        const codes = collected.map((invoice) => invoice.code).join('، ');
        throw new BadRequestException(`فواتير متحصلة بالفعل: ${codes}`);
      }
      const client = invoices[0].client;
      if (invoices.some((invoice) => invoice.client.id !== client.id)) {
        throw new BadRequestException('لازم كل الفواتير تكون لنفس العميل.');
      }

      const amount = roundMoney(
        invoices.reduce((sum, invoice) => sum + Number(invoice.netAmount), 0),
      );
      const clientName = invoices[0].clientName ?? client.name;
      const purpose = `تحصيل فواتير ${invoices.map((invoice) => invoice.code).join('، ')}`.slice(
        0,
        500,
      );
      const counterAccount = await this.ledger.clientAccount(
        manager,
        client.id,
        client.name,
        creator,
      );
      const voucher = await this.vouchers.create(
        manager,
        {
          type: VoucherType.RECEIPT,
          method: dto.method,
          date: dto.date,
          amount,
          partyName: clientName,
          purpose,
          counterAccount,
          bankAccountId: dto.bankAccountId,
        },
        creator,
      );
      if (dto.method === MoneyMethod.CHECK) {
        // The voucher already posted notes receivable against the client.
        await this.checks.create(
          manager,
          {
            ...dto.check!,
            direction: CheckDirection.RECEIVABLE,
            date: dto.date,
            amount,
            partyName: clientName,
            purpose,
            counterAccount,
            voucher,
          },
          creator,
        );
      }
      await repository.update(
        { id: In(ids) },
        { voucher: { id: voucher.id }, updatedBy: creator, updatedAt: new Date() },
      );
      return toVoucherView(voucher);
    });
  }
}
