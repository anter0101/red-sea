import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Account } from '../account/account.entity';
import { AccountSystemKey } from '../account/account-system-keys';
import { BankAccountService } from './bank-account.service';
import { CreateCheckDTO, QueryCheckDTO, SettleCheckDTO } from './dtos/treasury.dto';
import { TreasuryLedgerService } from './treasury-ledger.service';
import { BankAccount } from './bank-account.entity';
import { Check } from './check.entity';
import { Voucher } from './voucher.entity';
import { CheckDirection, CheckKind, CheckStatus, MoneyMethod } from './treasury.enums';
import { CheckView, toCheckView } from './treasury.mapper';
import { VoucherService } from './voucher.service';

export interface CheckInput {
  direction: CheckDirection;
  checkNumber: string;
  kind: CheckKind;
  date: string;
  dueDate?: string;
  amount: number;
  partyName: string;
  purpose: string;
  bankName?: string;
  bankAccount?: BankAccount | null;
  counterAccount: Account;
  voucher?: Voucher | null;
}

const RELATIONS = ['bankAccount', 'counterAccount', 'voucher'];

@Injectable()
export class CheckService {
  constructor(
    @InjectRepository(Check)
    private readonly repository: Repository<Check>,
    private readonly ledger: TreasuryLedgerService,
    private readonly bankAccounts: BankAccountService,
    private readonly vouchers: VoucherService,
  ) {}

  /** A check entered by hand: received from someone, or issued by the company. */
  async register(dto: CreateCheckDTO, creator?: string): Promise<CheckView> {
    return this.repository.manager.transaction(async (manager) => {
      const payable = dto.direction === CheckDirection.PAYABLE;
      const bankAccount = payable
        ? await this.bankAccounts.require(manager, dto.bankAccountId)
        : null;
      const counterAccount = await this.ledger.leaf(manager, dto.counterAccountId);
      const check = await this.create(
        manager,
        { ...dto, bankName: payable ? undefined : dto.bankName, bankAccount, counterAccount },
        creator,
      );
      const notes = await this.ledger.systemAccount(
        manager,
        payable ? AccountSystemKey.NOTES_PAYABLE : AccountSystemKey.NOTES_RECEIVABLE,
      );
      const transaction = await this.ledger.post(
        manager,
        {
          debit: payable ? counterAccount : notes,
          credit: payable ? notes : counterAccount,
          amount: check.amount,
          date: check.date,
          description: `${payable ? 'إصدار ورقة دفع' : 'استلام ورقة قبض'} ${check.number} - ${check.purpose}`,
          key: `check:${check.id}:issue`,
        },
        creator,
      );
      await manager
        .getRepository(Check)
        .update(check.id, { issueTransaction: { id: transaction.id } });
      return toCheckView(check);
    });
  }

  /** Numbers and saves the check. The caller owns the journal entry. */
  async create(manager: EntityManager, input: CheckInput, creator?: string): Promise<Check> {
    if (input.kind === CheckKind.POST_DATED && !input.dueDate) {
      throw new BadRequestException('اكتب تاريخ استحقاق الشيك المؤجل.');
    }
    if (input.direction === CheckDirection.RECEIVABLE && !input.bankName?.trim()) {
      throw new BadRequestException('اكتب البنك المسحوب عليه الشيك.');
    }
    const number = await this.ledger.nextNumber(
      manager,
      input.direction === CheckDirection.PAYABLE ? 'PAYABLE_CHECK' : 'RECEIVABLE_CHECK',
    );
    const repository = manager.getRepository(Check);
    return repository.save(
      repository.create({
        direction: input.direction,
        number,
        checkNumber: input.checkNumber.trim(),
        kind: input.kind,
        status: CheckStatus.PENDING,
        date: input.date.slice(0, 10),
        dueDate: input.kind === CheckKind.POST_DATED ? input.dueDate!.slice(0, 10) : null,
        amount: input.amount,
        partyName: input.partyName.trim(),
        purpose: input.purpose.trim(),
        bankName: input.bankName?.trim() || null,
        bankAccount: input.bankAccount ?? null,
        counterAccount: input.counterAccount,
        voucher: input.voucher ?? null,
        createdBy: creator,
        createdAt: new Date(),
      }),
    );
  }

  /** Collects a received check, or pays an issued one. */
  async settle(id: number, dto: SettleCheckDTO, creator?: string): Promise<CheckView> {
    return this.repository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Check);
      // Locked without joins: Postgres cannot lock the nullable side of an outer join.
      const locked = await repository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked) throw new NotFoundException('الشيك غير موجود');
      if (locked.status === CheckStatus.SETTLED) {
        throw new BadRequestException('الشيك ده متسدد بالفعل.');
      }
      const check = (await repository.findOne({
        where: { id },
        relations: [...RELATIONS, 'bankAccount.account'],
      }))!;
      const date = dto.date.slice(0, 10);
      const payable = check.direction === CheckDirection.PAYABLE;

      let debit: Account;
      let credit: Account;
      if (payable) {
        debit = await this.ledger.systemAccount(manager, AccountSystemKey.NOTES_PAYABLE);
        credit = check.bankAccount!.account;
      } else {
        if (check.kind === CheckKind.POST_DATED && dto.method !== MoneyMethod.BANK) {
          throw new BadRequestException('الشيك المؤجل بيتحصل في البنك.');
        }
        debit = (await this.vouchers.moneyAccount(manager, dto.method, dto.bankAccountId)).account;
        credit = await this.ledger.systemAccount(manager, AccountSystemKey.NOTES_RECEIVABLE);
      }

      const transaction = await this.ledger.post(
        manager,
        {
          debit,
          credit,
          amount: check.amount,
          date,
          description: `${payable ? 'سداد ورقة دفع' : 'تحصيل ورقة قبض'} ${check.number}`,
          key: `check:${check.id}:settle`,
        },
        creator,
      );
      await repository.update(id, {
        status: CheckStatus.SETTLED,
        settledDate: date,
        settlementTransaction: { id: transaction.id },
        updatedBy: creator,
        updatedAt: new Date(),
      });
      return toCheckView({ ...check, status: CheckStatus.SETTLED, settledDate: date });
    });
  }

  async findAndCount(query: QueryCheckDTO): Promise<[CheckView[], number]> {
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 10);
    const [rows, count] = await this.repository.findAndCount({
      where: query.direction ? { direction: query.direction } : {},
      relations: RELATIONS,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return [rows.map(toCheckView), count];
  }
}
