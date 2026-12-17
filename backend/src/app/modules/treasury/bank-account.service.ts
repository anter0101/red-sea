import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Account, AccountType } from '../account/account.entity';
import { AccountService } from '../account/account.service';
import { BankAccount } from './bank-account.entity';
import { CreateBankAccountDTO } from './dtos/treasury.dto';
import { TreasuryLedgerService } from './treasury-ledger.service';

export interface BankAccountView {
  id: number;
  bankName: string;
  accountNumber: string;
}

@Injectable()
export class BankAccountService {
  constructor(
    @InjectRepository(BankAccount)
    private readonly repository: Repository<BankAccount>,
    private readonly accountService: AccountService,
    private readonly ledger: TreasuryLedgerService,
  ) {}

  async findAll(): Promise<BankAccountView[]> {
    const rows = await this.repository.find({ order: { bankName: 'ASC', id: 'ASC' } });
    return rows.map(toView);
  }

  /** Adds the bank and its account in the chart of accounts. */
  async create(dto: CreateBankAccountDTO, creator?: string): Promise<BankAccountView> {
    const bankName = dto.bankName.trim();
    const accountNumber = dto.accountNumber.trim();
    return this.repository.manager.transaction(async (manager) => {
      const parent = await this.ledger.banksParent(manager);
      const repository = manager.getRepository(BankAccount);
      if (await repository.findOne({ where: { bankName, accountNumber } })) {
        throw new BadRequestException('الحساب البنكي ده متسجل قبل كده.');
      }
      const account = new Account();
      account.name = `${bankName} - ${accountNumber}`;
      account.parentAccount = parent;
      account.type = AccountType.CASH;
      account.isLeaf = true;
      const saved = await this.accountService.save(account, creator, manager);
      return toView(
        await repository.save(
          repository.create({
            bankName,
            accountNumber,
            account: saved,
            createdBy: creator,
            createdAt: new Date(),
          }),
        ),
      );
    });
  }

  async require(manager: EntityManager, id?: number): Promise<BankAccount> {
    const bank = id
      ? await manager.getRepository(BankAccount).findOne({ where: { id }, relations: ['account'] })
      : null;
    if (!bank) throw new BadRequestException('اختار الحساب البنكي.');
    return bank;
  }
}

function toView(row: BankAccount): BankAccountView {
  return { id: row.id, bankName: row.bankName, accountNumber: row.accountNumber };
}
