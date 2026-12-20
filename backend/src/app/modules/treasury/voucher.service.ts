import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Account } from '../account/account.entity';
import { BankAccountService } from './bank-account.service';
import { CreateVoucherDTO, QueryVoucherDTO } from './dtos/treasury.dto';
import { TreasuryLedgerService } from './treasury-ledger.service';
import { BankAccount } from './bank-account.entity';
import { Voucher } from './voucher.entity';
import { MoneyMethod, VoucherType } from './treasury.enums';
import { AccountSystemKey } from '../account/account-system-keys';
import { toVoucherView, VoucherView } from './treasury.mapper';

export interface VoucherInput {
  type: VoucherType;
  method: MoneyMethod;
  date: string;
  amount: number;
  partyName: string;
  purpose: string;
  counterAccount: Account;
  bankAccountId?: number;
}

const RELATIONS = ['moneyAccount', 'counterAccount', 'bankAccount', 'transaction'];

@Injectable()
export class VoucherService {
  constructor(
    @InjectRepository(Voucher)
    private readonly repository: Repository<Voucher>,
    private readonly ledger: TreasuryLedgerService,
    private readonly bankAccounts: BankAccountService,
  ) {}

  async issue(dto: CreateVoucherDTO, creator?: string): Promise<VoucherView> {
    return this.repository.manager.transaction(async (manager) => {
      const counterAccount = await this.ledger.leaf(manager, dto.counterAccountId);
      const voucher = await this.create(manager, { ...dto, counterAccount }, creator);
      return toVoucherView(voucher);
    });
  }

  /**
   * Numbers, saves and posts a voucher. A receipt debits the money account and credits X;
   * a payment is the reverse.
   */
  async create(manager: EntityManager, input: VoucherInput, creator?: string): Promise<Voucher> {
    const receipt = input.type === VoucherType.RECEIPT;
    const { account: moneyAccount, bank } = await this.moneyAccount(
      manager,
      input.method,
      input.bankAccountId,
    );
    const number = await this.ledger.nextNumber(
      manager,
      receipt ? 'RECEIPT_VOUCHER' : 'PAYMENT_VOUCHER',
    );
    const repository = manager.getRepository(Voucher);
    const voucher = await repository.save(
      repository.create({
        type: input.type,
        number,
        method: input.method,
        date: input.date.slice(0, 10),
        amount: input.amount,
        partyName: input.partyName.trim(),
        purpose: input.purpose.trim(),
        moneyAccount,
        counterAccount: input.counterAccount,
        bankAccount: bank,
        createdBy: creator,
        createdAt: new Date(),
      }),
    );
    voucher.transaction = await this.ledger.post(
      manager,
      {
        debit: receipt ? moneyAccount : input.counterAccount,
        credit: receipt ? input.counterAccount : moneyAccount,
        amount: input.amount,
        date: voucher.date,
        description: `${receipt ? 'إذن استلام' : 'إذن صرف'} ${number} - ${voucher.purpose}`,
        key: `voucher:${voucher.id}`,
      },
      creator,
    );
    await repository.update(voucher.id, { transaction: { id: voucher.transaction.id } });
    return voucher;
  }

  async moneyAccount(
    manager: EntityManager,
    method: MoneyMethod,
    bankAccountId?: number,
  ): Promise<{ account: Account; bank: BankAccount | null }> {
    if (method === MoneyMethod.BANK) {
      const bank = await this.bankAccounts.require(manager, bankAccountId);
      return { account: bank.account, bank };
    }
    const key =
      method === MoneyMethod.CASH ? AccountSystemKey.TREASURY : AccountSystemKey.NOTES_RECEIVABLE;
    return { account: await this.ledger.systemAccount(manager, key), bank: null };
  }

  async findAndCount(query: QueryVoucherDTO): Promise<[VoucherView[], number]> {
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 10);
    const [rows, count] = await this.repository.findAndCount({
      where: query.type ? { type: query.type } : {},
      relations: RELATIONS,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return [rows.map(toVoucherView), count];
  }
}
