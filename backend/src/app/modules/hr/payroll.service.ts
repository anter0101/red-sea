import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Repository } from 'typeorm';
import { SalaryJourneyCommission } from '../salary/salary-journey-commission.entity';
import { SalaryWorkDay } from '../salary/salary-work-day.entity';
import { Salary } from '../salary/salary.entity';
import { PayrollDTO, RecordCommissionDTO, RecordWorkDayDTO } from './dtos/payroll.dto';
import { computePayroll, monthRange } from './payroll.util';

const asDate = (value: string) => value as unknown as Date;

@Injectable()
export class PayrollService {
  constructor(
    @InjectRepository(Salary) private readonly salaries: Repository<Salary>,
    @InjectRepository(SalaryWorkDay) private readonly workDays: Repository<SalaryWorkDay>,
    @InjectRepository(SalaryJourneyCommission)
    private readonly commissions: Repository<SalaryJourneyCommission>,
  ) {}

  /** One row per person with a salary setup, for the given month. */
  async run(month: string): Promise<PayrollDTO> {
    const range = monthRange(month);
    if (!range) throw new BadRequestException('month must be YYYY-MM');

    const [salaries, days, commissions] = await Promise.all([
      this.salaries.find({
        where: { deletedAt: IsNull(), user: { deletedAt: IsNull() } },
        relations: ['user'],
      }),
      this.workDays.find({
        where: { workDate: Between(asDate(range.start), asDate(range.end)) },
        relations: ['salary'],
      }),
      this.commissions.find({
        where: { commissionDate: Between(asDate(range.start), asDate(range.end)) },
        relations: ['salary'],
      }),
    ]);

    const daysBySalary = new Map<number, number>();
    for (const d of days) daysBySalary.set(d.salary.id, (daysBySalary.get(d.salary.id) ?? 0) + 1);
    const commissionBySalary = new Map<number, number>();
    for (const c of commissions) {
      commissionBySalary.set(
        c.salary.id,
        (commissionBySalary.get(c.salary.id) ?? 0) + Number(c.amount),
      );
    }

    const rows = salaries.map((s) => {
      const workDays = daysBySalary.get(s.id) ?? 0;
      const line = computePayroll({
        salaryType: s.salaryType,
        salaryAmount: s.salaryAmount,
        dailyWorkPrice: s.dailyWorkPrice,
        workDays,
        commissionTotal: commissionBySalary.get(s.id) ?? 0,
      });
      const u = s.user;
      return {
        userId: u.id,
        name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || u.email || '',
        branchId: u.branchId ?? undefined,
        salaryType: s.salaryType ?? undefined,
        workDays,
        ...line,
      };
    });
    rows.sort((a, b) => a.name.localeCompare(b.name));

    return {
      month,
      rows,
      grandTotal: Math.round(rows.reduce((sum, r) => sum + r.total, 0) * 100) / 100,
    };
  }

  private async salaryOf(userId: number): Promise<Salary> {
    const salary = await this.salaries.findOne({
      where: { user: { id: userId }, deletedAt: IsNull() },
    });
    if (!salary) throw new BadRequestException('This user has no salary set up yet');
    return salary;
  }

  async recordWorkDay(dto: RecordWorkDayDTO, by?: string): Promise<SalaryWorkDay> {
    const salary = await this.salaryOf(dto.userId);
    const exists = await this.workDays.findOne({
      where: { salary: { id: salary.id }, workDate: asDate(dto.workDate.slice(0, 10)) },
    });
    if (exists) throw new BadRequestException('This work day is already recorded');
    return this.workDays.save(
      this.workDays.create({
        salary,
        workDate: asDate(dto.workDate.slice(0, 10)),
        notes: dto.notes,
        createdBy: by,
        createdAt: new Date(),
      }),
    );
  }

  async recordCommission(dto: RecordCommissionDTO, by?: string): Promise<SalaryJourneyCommission> {
    const salary = await this.salaryOf(dto.userId);
    return this.commissions.save(
      this.commissions.create({
        salary,
        amount: dto.amount,
        commissionDate: asDate(dto.commissionDate.slice(0, 10)),
        notes: dto.notes,
        createdBy: by,
        createdAt: new Date(),
      }),
    );
  }
}
