import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { buildPersonAccountName } from '../account/person-account.constants';
import { SalaryJourneyCommission } from '../salary/salary-journey-commission.entity';
import { SalaryWorkDay } from '../salary/salary-work-day.entity';
import { Salary } from '../salary/salary.entity';
import { Transaction } from '../transaction/transaction.entity';
import { User } from '../user/user.entity';
import { PersonLogItemDTO, PersonProfileDTO } from './dtos/person-profile.dto';
import { PayrollEntry } from './payroll-entry.entity';
import { sortLog, totalsOf } from './person-profile.util';
import { SalaryLoan } from './salary-loan.entity';

const day = (value: string | Date | null | undefined): string =>
  value ? (typeof value === 'string' ? value : value.toISOString()).slice(0, 10) : '';

@Injectable()
export class PersonProfileService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Salary) private readonly salaries: Repository<Salary>,
    @InjectRepository(SalaryWorkDay) private readonly workDays: Repository<SalaryWorkDay>,
    @InjectRepository(SalaryJourneyCommission)
    private readonly commissions: Repository<SalaryJourneyCommission>,
    @InjectRepository(PayrollEntry) private readonly entries: Repository<PayrollEntry>,
    @InjectRepository(SalaryLoan) private readonly loans: Repository<SalaryLoan>,
    @InjectRepository(Transaction) private readonly transactions: Repository<Transaction>,
  ) {}

  /** Who the person is, their salary setup and every salary-related event, newest first. */
  async get(userId: number): Promise<PersonProfileDTO> {
    const user = await this.users.findOne({ where: { id: userId, deletedAt: IsNull() } });
    if (!user) throw new NotFoundException(`User with id ${userId} not found`);

    const salary = await this.salaries.findOne({
      where: { user: { id: userId }, deletedAt: IsNull() },
    });
    const [entries, loans, days, commissions] = await Promise.all([
      this.entries.find({ where: { userId, deletedAt: IsNull() } }),
      this.loans.find({ where: { userId, deletedAt: IsNull() } }),
      salary
        ? this.workDays.find({ where: { salary: { id: salary.id }, deletedAt: IsNull() } })
        : Promise.resolve([]),
      salary
        ? this.commissions.find({ where: { salary: { id: salary.id }, deletedAt: IsNull() } })
        : Promise.resolve([]),
    ]);

    const txIds = [...entries, ...loans]
      .map((e) => e.transactionId)
      .filter((id): id is number => !!id);
    const codes = new Map<number, string>();
    if (txIds.length > 0) {
      for (const t of await this.transactions.find({ where: { id: In(txIds) } })) {
        codes.set(t.id, t.code);
      }
    }
    const withTx = (id?: number | null) =>
      id ? { transactionId: id, transactionCode: codes.get(id) } : {};

    const log: PersonLogItemDTO[] = [
      ...entries.map((e) => ({
        kind: e.type,
        date: day(e.createdAt) || `${e.month}-01`,
        month: e.month,
        amount: Number(e.amount),
        note: e.note ?? undefined,
        entryId: e.id,
        ...withTx(e.transactionId),
      })),
      ...loans.map((l) => ({
        kind: 'LOAN' as const,
        date: day(l.loanDate),
        amount: Number(l.amount),
        note: l.note ?? undefined,
        entryId: l.id,
        ...withTx(l.transactionId),
      })),
      ...days.map((d) => ({
        kind: 'WORK_DAY' as const,
        date: day(d.workDate),
        month: day(d.workDate).slice(0, 7),
        amount: 0,
        note: d.notes ?? undefined,
        entryId: d.id,
      })),
      ...commissions.map((c) => ({
        kind: 'COMMISSION' as const,
        date: day(c.commissionDate),
        month: day(c.commissionDate).slice(0, 7),
        amount: Number(c.amount),
        note: c.notes ?? undefined,
        entryId: c.id,
      })),
    ];

    const branch = user.branchId
      ? await this.users.manager.query(`SELECT "name" FROM "branches" WHERE "id" = $1`, [
          user.branchId,
        ])
      : [];

    return {
      id: user.id,
      name: buildPersonAccountName(user.firstName, user.lastName, user.username || user.email),
      email: user.email,
      role: user.role,
      status: user.status,
      branchId: user.branchId ?? undefined,
      branchName: branch[0]?.name,
      salaryType: salary?.salaryType,
      salaryAmount: salary?.salaryAmount === undefined ? undefined : Number(salary.salaryAmount),
      dailyWorkPrice:
        salary?.dailyWorkPrice === undefined ? undefined : Number(salary.dailyWorkPrice),
      ...totalsOf(log),
      log: sortLog(log),
    };
  }
}
