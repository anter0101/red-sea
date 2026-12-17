import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/core/utils/base.entity';
import { Account } from '../account/account.entity';
import { Transaction } from '../transaction/transaction.entity';
import { BankAccount } from './bank-account.entity';
import { moneyColumn as money } from './money.column';
import { MoneyMethod, VoucherType } from './treasury.enums';

@Entity('vouchers')
export class Voucher extends BaseEntity {
  @Column({ type: 'varchar', length: 10 })
  type: VoucherType;

  @Column({ type: 'int' })
  number: number;

  @Column({ type: 'varchar', length: 10 })
  method: MoneyMethod;

  @Column({ type: 'date' })
  date: string;

  @Column(money)
  amount: number;

  @Column({ name: 'party_name', type: 'varchar', length: 255 })
  partyName: string;

  @Column({ type: 'varchar', length: 500 })
  purpose: string;

  /** Treasury, bank or notes receivable. */
  @ManyToOne(() => Account, { nullable: false })
  @JoinColumn({ name: 'money_account_id' })
  moneyAccount: Account;

  @ManyToOne(() => Account, { nullable: false })
  @JoinColumn({ name: 'counter_account_id' })
  counterAccount: Account;

  @ManyToOne(() => BankAccount, { nullable: true })
  @JoinColumn({ name: 'bank_account_id' })
  bankAccount?: BankAccount | null;

  @ManyToOne(() => Transaction, { nullable: true })
  @JoinColumn({ name: 'transaction_id' })
  transaction?: Transaction | null;
}
