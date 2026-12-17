import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/core/utils/base.entity';
import { Account } from '../account/account.entity';

@Entity('bank_accounts')
export class BankAccount extends BaseEntity {
  @Column({ name: 'bank_name', type: 'varchar', length: 120 })
  bankName: string;

  @Column({ name: 'account_number', type: 'varchar', length: 60 })
  accountNumber: string;

  @ManyToOne(() => Account, { nullable: false })
  @JoinColumn({ name: 'account_id' })
  account: Account;
}
