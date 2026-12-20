import { BaseEntity } from 'src/core/utils/base.entity';
import { Column, Entity } from 'typeorm';

export enum PayrollEntryType {
  /** Cash paid out of the treasury. */
  PAYMENT = 'PAYMENT',
  /** Penalty or discount: lowers what is owed, no cash moves. */
  DEDUCTION = 'DEDUCTION',
  /** Part of a loan settled from this month's pay. */
  LOAN_REPAYMENT = 'LOAN_REPAYMENT',
}

@Entity('payroll_entries')
export class PayrollEntry extends BaseEntity {
  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  /** `YYYY-MM` the entry belongs to. */
  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({ type: 'varchar', length: 20 })
  type: PayrollEntryType;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: number;

  @Column({ type: 'text', nullable: true })
  note?: string;

  @Column({ name: 'transaction_id', type: 'int', nullable: true })
  transactionId?: number | null;
}
