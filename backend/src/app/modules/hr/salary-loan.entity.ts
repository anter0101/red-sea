import { BaseEntity } from 'src/core/utils/base.entity';
import { Column, Entity } from 'typeorm';

/** A loan (سلفة) paid to a person; settled through LOAN_REPAYMENT payroll entries. */
@Entity('salary_loans')
export class SalaryLoan extends BaseEntity {
  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: number;

  @Column({ name: 'loan_date', type: 'date' })
  loanDate: Date;

  @Column({ type: 'text', nullable: true })
  note?: string;

  @Column({ name: 'transaction_id', type: 'int', nullable: true })
  transactionId?: number | null;
}
