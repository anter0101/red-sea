import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Driver } from '../driver/driver.entity';
import { UserAttachment } from '../user-attachment/user-attachment.entity';
import { User } from '../user/user.entity';
import { HrController } from './hr.controller';
import { ExpiringDocumentsService } from './expiring-documents.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserAttachment, Driver])],
  controllers: [HrController],
  providers: [ExpiringDocumentsService],
})
export class HrModule {}
