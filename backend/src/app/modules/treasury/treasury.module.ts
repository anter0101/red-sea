import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountModule } from '../account/account.module';
import { TransactionModule } from '../transaction/transaction.module';
import { BankAccountService } from './bank-account.service';
import { CheckService } from './check.service';
import { TreasuryLedgerService } from './treasury-ledger.service';
import { BankAccountController, CheckController, VoucherController } from './treasury.controller';
import { BankAccount } from './bank-account.entity';
import { Check } from './check.entity';
import { Voucher } from './voucher.entity';
import { VoucherService } from './voucher.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([BankAccount, Voucher, Check]),
    AccountModule,
    TransactionModule,
  ],
  controllers: [BankAccountController, VoucherController, CheckController],
  providers: [TreasuryLedgerService, BankAccountService, VoucherService, CheckService],
  exports: [TreasuryLedgerService, VoucherService, CheckService],
})
export class TreasuryModule {}
