import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Account, AccountType, normalBalanceType } from '../account/account.entity';
import { AccountActorType, AccountSystemKey } from '../account/account-system-keys';
import { AccountService } from '../account/account.service';
import { Transaction, TransactionStatus } from '../transaction/transaction.entity';
import { TransactionService } from '../transaction/transaction.service';
import { EntryType, TransactionLine } from '../transaction-line/transaction-line.entity';

/** One sequence for every voucher and one for every check, whatever the type. */
export type DocumentKey = 'VOUCHER' | 'CHECK';

const SEEDED = {
  [AccountSystemKey.TREASURY]: 'الخزينه',
  [AccountSystemKey.NOTES_RECEIVABLE]: 'ا.قبض',
  [AccountSystemKey.NOTES_PAYABLE]: 'ا.دفع',
};

export interface PostEntry {
  debit: Account;
  credit: Account;
  amount: number;
  date: string;
  description: string;
  key: string;
}

/** Chart accounts, document serials and two-line journal entries used by vouchers and checks. */
@Injectable()
export class TreasuryLedgerService {
  constructor(
    private readonly accountService: AccountService,
    private readonly transactionService: TransactionService,
  ) {}

  /** The row lock holds the serial until commit, so a rollback gives it back. */
  async nextNumber(manager: EntityManager, key: DocumentKey): Promise<number> {
    const [rows] = (await manager.query(
      'UPDATE document_sequences SET next_value = next_value + 1 WHERE key = $1 RETURNING next_value - 1 AS number',
      [key],
    )) as [Array<{ number: number }>, number];
    return Number(rows[0].number);
  }

  async post(manager: EntityManager, entry: PostEntry, creator?: string): Promise<Transaction> {
    if (entry.debit.id === entry.credit.id) {
      throw new BadRequestException('مينفعش القيد يكون مدين ودائن على نفس الحساب.');
    }
    // Transaction codes come from MAX(id); one poster at a time keeps them unique.
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('treasury-posting'))`);

    const transaction = new Transaction();
    transaction.date = entry.date as unknown as Date;
    transaction.description = entry.description;
    transaction.status = TransactionStatus.POSTED;
    transaction.idempotencyKey = entry.key;
    transaction.transactionLines = [
      [entry.debit, EntryType.DEBIT] as const,
      [entry.credit, EntryType.CREDIT] as const,
    ].map(([account, entryType]) => {
      const line = new TransactionLine();
      line.account = account;
      line.entryType = entryType;
      line.amount = entry.amount;
      line.description = entry.description;
      return line;
    });
    return this.transactionService.save(transaction, creator, manager);
  }

  /** An account the user picked from the chart. */
  async leaf(manager: EntityManager, id: number): Promise<Account> {
    const repository = manager.getRepository(Account);
    const account = await repository.findOne({ where: { id } });
    const children = await repository.count({ where: { parentAccount: { id } } });
    if (!account || !account.isLeaf || children > 0) {
      throw new BadRequestException('اختار حساب فرعي من دليل الحسابات.');
    }
    return account;
  }

  async clientAccount(
    manager: EntityManager,
    clientId: number,
    clientName: string,
    creator?: string,
  ): Promise<Account> {
    await this.accountService.createClientAccounts(clientId, clientName, creator, manager);
    const account = await this.accountService.findActorLeaf(
      AccountSystemKey.CLIENTS,
      AccountActorType.CLIENT,
      clientId,
      manager,
    );
    if (!account) throw new BadRequestException('حساب العميل مش موجود.');
    return account;
  }

  /** Seeded accounts had no system key, so the first use finds them by name and tags them. */
  async systemAccount(manager: EntityManager, key: keyof typeof SEEDED): Promise<Account> {
    const repository = manager.getRepository(Account);
    const tagged = await repository.findOne({ where: { systemKey: key } });
    if (tagged) return tagged;
    const byName = await repository.findOne({ where: { name: SEEDED[key] } });
    if (!byName) {
      throw new BadRequestException(`حساب ${SEEDED[key]} مش موجود في دليل الحسابات.`);
    }
    await repository.update(byName.id, { systemKey: key });
    return byName;
  }

  /**
   * Parent of the company bank accounts. The seeded البنك account is reused while it is unused;
   * once it carries a balance it must stay postable, so a separate parent is made.
   */
  async banksParent(manager: EntityManager): Promise<Account> {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('treasury-banks'))`);
    const repository = manager.getRepository(Account);
    const tagged = await repository.findOne({ where: { systemKey: AccountSystemKey.BANKS } });
    if (tagged) return tagged;

    const bank = await repository.findOne({
      where: { name: 'البنك' },
      relations: ['parentAccount'],
    });
    if (!bank) throw new BadRequestException('حساب البنك مش موجود في دليل الحسابات.');
    const used = await manager
      .getRepository(TransactionLine)
      .count({ where: { account: { id: bank.id } } });
    if (!used && Number(bank.openingBalance ?? 0) === 0) {
      await repository.update(bank.id, { systemKey: AccountSystemKey.BANKS });
      return bank;
    }

    const parent = new Account();
    parent.name = 'حسابات البنوك';
    parent.parentAccount = bank.parentAccount;
    parent.type = AccountType.ASSET;
    parent.normalBalance = normalBalanceType.DEBIT;
    parent.isLeaf = false;
    parent.isSystem = true;
    parent.systemKey = AccountSystemKey.BANKS;
    return this.accountService.save(parent, 'system', manager);
  }
}
