import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/core/utils/base.entity';
import { Account } from '../account/account.entity';
import { Transaction } from '../transaction/transaction.entity';
import { BankAccount } from './bank-account.entity';
import { moneyColumn as money } from './money.column';
import { CheckDirection, CheckKind, CheckStatus } from './treasury.enums';
import { Voucher } from './voucher.entity';

@Entity('checks')
export class Check extends BaseEntity {
  @Column({ type: 'varchar', length: 12 })
  direction: CheckDirection;

  /** System serial. */
  @Column({ type: 'int' })
  number: number;

  /** As printed on the paper check. */
  @Column({ name: 'check_number', type: 'varchar', length: 60 })
  checkNumber: string;

  @Column({ type: 'varchar', length: 12 })
  kind: CheckKind;

  @Column({ type: 'varchar', length: 10, default: CheckStatus.PENDING })
  status: CheckStatus;

  @Column({ type: 'date' })
  date: string;

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate?: string | null;

  @Column(money)
  amount: number;

  @Column({ name: 'party_name', type: 'varchar', length: 255 })
  partyName: string;

  @Column({ type: 'varchar', length: 500 })
  purpose: string;

  /** Bank a received check is drawn on. */
  @Column({ name: 'bank_name', type: 'varchar', length: 120, nullable: true })
  bankName?: string | null;

  /** Company bank an issued check is paid from. */
  @ManyToOne(() => BankAccount, { nullable: true })
  @JoinColumn({ name: 'bank_account_id' })
  bankAccount?: BankAccount | null;

  @ManyToOne(() => Account, { nullable: false })
  @JoinColumn({ name: 'counter_account_id' })
  counterAccount: Account;

  @ManyToOne(() => Voucher, { nullable: true })
  @JoinColumn({ name: 'voucher_id' })
  voucher?: Voucher | null;

  @ManyToOne(() => Transaction, { nullable: true })
  @JoinColumn({ name: 'issue_transaction_id' })
  issueTransaction?: Transaction | null;

  @ManyToOne(() => Transaction, { nullable: true })
  @JoinColumn({ name: 'settlement_transaction_id' })
  settlementTransaction?: Transaction | null;

  @Column({ name: 'settled_date', type: 'date', nullable: true })
  settledDate?: string | null;
}
