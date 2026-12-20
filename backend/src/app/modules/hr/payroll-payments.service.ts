import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { withTransaction } from 'src/core/utils/transaction';
import { Account } from '../account/account.entity';
import { AccountService } from '../account/account.service';
import {
  ACCOUNT_PARENT_LOAN,
  ACCOUNT_PARENT_SALARIES,
  buildPersonAccountName,
} from '../account/person-account.constants';
import { Transaction, TransactionStatus } from '../transaction/transaction.entity';
import { EntryType, TransactionLine } from '../transaction-line/transaction-line.entity';
import { TransactionService } from '../transaction/transaction.service';
import { User } from '../user/user.entity';
import { GrantLoanDTO, PayrollMoneyDTO } from './dtos/payroll.dto';
import { PayrollEntry, PayrollEntryType } from './payroll-entry.entity';
import { PayrollService } from './payroll.service';
import { SalaryLoan } from './salary-loan.entity';

const TREASURY_ACCOUNT = 'الخزينه';
const EPS = 0.005;

@Injectable()
export class PayrollPaymentsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly payroll: PayrollService,
    private readonly accounts: AccountService,
    private readonly transactions: TransactionService,
    @InjectRepository(PayrollEntry) private readonly entries: Repository<PayrollEntry>,
  ) {}

  /** Cash salary: DR the person's رواتب account, CR the treasury. */
  async pay(dto: PayrollMoneyDTO, by?: string): Promise<PayrollEntry> {
    const row = await this.rowOf(dto.userId, dto.month);
    this.assertWithin(dto.amount, row.remaining, 'what is still owed for this month');

    return withTransaction(this.dataSource, async (manager) => {
      const user = await this.userOf(dto.userId, manager);
      const treasury = await this.treasury(manager);
      if (!(await this.accounts.checkAvailableBalance(treasury.id, dto.amount))) {
        throw new BadRequestException('Treasury balance is not enough');
      }
      const salary = await this.personAccount(user, ACCOUNT_PARENT_SALARIES, by, manager);
      const name = this.nameOf(user);
      const tx = await this.post(
        `صرف راتب ${name} عن شهر ${dto.month}`,
        salary,
        treasury,
        dto.amount,
        by,
        manager,
      );
      return this.saveEntry(manager, dto, PayrollEntryType.PAYMENT, tx.id, by);
    });
  }

  /** Penalty or discount: lowers what is owed. No journal entry, no cash. */
  async deduct(dto: PayrollMoneyDTO, by?: string): Promise<PayrollEntry> {
    const row = await this.rowOf(dto.userId, dto.month);
    this.assertWithin(dto.amount, row.remaining, 'what is still owed for this month');
    return this.saveEntry(this.entries.manager, dto, PayrollEntryType.DEDUCTION, null, by);
  }

  async removeDeduction(id: number, by?: string): Promise<void> {
    const entry = await this.entries.findOne({
      where: { id, type: PayrollEntryType.DEDUCTION, deletedAt: IsNull() },
    });
    if (!entry) throw new NotFoundException('Deduction not found');
    entry.deletedAt = new Date();
    entry.deletedBy = by;
    await this.entries.save(entry);
  }

  /** Settles part of a loan from this month's pay: DR رواتب, CR سلف. */
  async repayLoan(dto: PayrollMoneyDTO, by?: string): Promise<PayrollEntry> {
    const row = await this.rowOf(dto.userId, dto.month);
    this.assertWithin(dto.amount, row.remaining, 'what is still owed for this month');
    this.assertWithin(dto.amount, row.loanOutstanding, 'the loan still outstanding');

    return withTransaction(this.dataSource, async (manager) => {
      const user = await this.userOf(dto.userId, manager);
      const salary = await this.personAccount(user, ACCOUNT_PARENT_SALARIES, by, manager);
      const loan = await this.personAccount(user, ACCOUNT_PARENT_LOAN, by, manager);
      const tx = await this.post(
        `سداد سلفة ${this.nameOf(user)} من راتب شهر ${dto.month}`,
        salary,
        loan,
        dto.amount,
        by,
        manager,
      );
      return this.saveEntry(manager, dto, PayrollEntryType.LOAN_REPAYMENT, tx.id, by);
    });
  }

  /** Cash loan: DR the person's سلف account, CR the treasury. */
  async grantLoan(dto: GrantLoanDTO, by?: string): Promise<SalaryLoan> {
    return withTransaction(this.dataSource, async (manager) => {
      const user = await this.userOf(dto.userId, manager);
      const treasury = await this.treasury(manager);
      if (!(await this.accounts.checkAvailableBalance(treasury.id, dto.amount))) {
        throw new BadRequestException('Treasury balance is not enough');
      }
      const loan = await this.personAccount(user, ACCOUNT_PARENT_LOAN, by, manager);
      const tx = await this.post(
        `سلفة للموظف ${this.nameOf(user)}`,
        loan,
        treasury,
        dto.amount,
        by,
        manager,
      );
      return manager.getRepository(SalaryLoan).save({
        userId: dto.userId,
        amount: dto.amount,
        loanDate: dto.loanDate.slice(0, 10) as unknown as Date,
        note: dto.note,
        transactionId: tx.id,
        createdBy: by,
        createdAt: new Date(),
      });
    });
  }

  /** Entries of one person and month, newest first, for the history dialog. */
  history(userId: number, month: string): Promise<PayrollEntry[]> {
    return this.entries.find({
      where: { userId, month, deletedAt: IsNull() },
      order: { id: 'DESC' },
    });
  }

  private async rowOf(userId: number, month: string) {
    const result = await this.payroll.run(month, userId);
    const row = result.rows[0];
    if (!row) throw new BadRequestException('This person has no salary set up');
    return row;
  }

  private assertWithin(amount: number, limit: number, what: string): void {
    if (amount > limit + EPS) {
      throw new BadRequestException(`Amount is more than ${what} (${limit})`);
    }
  }

  private async userOf(userId: number, manager: EntityManager): Promise<User> {
    const user = await manager.getRepository(User).findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return user;
  }

  private nameOf(user: User): string {
    return buildPersonAccountName(user.firstName, user.lastName, `User ${user.id}`);
  }

  private async treasury(manager: EntityManager): Promise<Account> {
    const account = await manager
      .getRepository(Account)
      .findOne({ where: { name: TREASURY_ACCOUNT } });
    if (!account) throw new NotFoundException('Treasury account not found');
    return account;
  }

  /** The person's leaf under a parent such as رواتب / سلف; created when missing. */
  private async personAccount(
    user: User,
    parent: string,
    by: string | undefined,
    manager: EntityManager,
  ): Promise<Account> {
    const [account] = await this.accounts.createPersonSubAccounts(
      this.nameOf(user),
      [parent],
      by,
      manager,
    );
    return account;
  }

  private post(
    description: string,
    debit: Account,
    credit: Account,
    amount: number,
    by: string | undefined,
    manager: EntityManager,
  ): Promise<Transaction> {
    const line = (account: Account, entryType: EntryType) => {
      const l = new TransactionLine();
      l.account = account;
      l.entryType = entryType;
      l.amount = amount;
      l.description = description;
      return l;
    };
    const tx = new Transaction();
    tx.date = new Date();
    tx.description = description;
    tx.status = TransactionStatus.POSTED;
    tx.transactionLines = [line(debit, EntryType.DEBIT), line(credit, EntryType.CREDIT)];
    return this.transactions.save(tx, by, manager);
  }

  private saveEntry(
    manager: EntityManager,
    dto: PayrollMoneyDTO,
    type: PayrollEntryType,
    transactionId: number | null,
    by?: string,
  ): Promise<PayrollEntry> {
    return manager.getRepository(PayrollEntry).save({
      userId: dto.userId,
      month: dto.month,
      type,
      amount: dto.amount,
      note: dto.note,
      transactionId,
      createdBy: by,
      createdAt: new Date(),
    });
  }
}
