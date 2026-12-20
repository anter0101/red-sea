import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Driver } from '../driver/driver.entity';
import { UserAttachment } from '../user-attachment/user-attachment.entity';
import { User } from '../user/user.entity';
import { SalaryJourneyCommission } from '../salary/salary-journey-commission.entity';
import { SalaryWorkDay } from '../salary/salary-work-day.entity';
import { Salary } from '../salary/salary.entity';
import { PayrollService } from './payroll.service';
import { HrController } from './hr.controller';
import { ExpiringDocumentsService } from './expiring-documents.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      UserAttachment,
      Driver,
      Salary,
      SalaryWorkDay,
      SalaryJourneyCommission,
    ]),
  ],
  controllers: [HrController],
  providers: [ExpiringDocumentsService, PayrollService],
})
export class HrModule {}
