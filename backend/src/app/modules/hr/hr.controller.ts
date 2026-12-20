import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthUser, PermissionsGuard, RequirePermission } from 'src/core/security';
import { ExpiringDocumentsDTO, ExpiringDocumentsQueryDTO } from './dtos/expiring-documents.dto';
import {
  GrantLoanDTO,
  PayrollDTO,
  PayrollMoneyDTO,
  PayrollQueryDTO,
  RecordCommissionDTO,
  RecordWorkDayDTO,
} from './dtos/payroll.dto';
import { PersonProfileDTO } from './dtos/person-profile.dto';
import { PersonProfileService } from './person-profile.service';
import { PayrollPaymentsService } from './payroll-payments.service';
import { PayrollService } from './payroll.service';
import { ExpiringDocumentsService } from './expiring-documents.service';

@Controller('api/hr')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('hr-module')
export class HrController {
  constructor(
    private readonly expiringDocuments: ExpiringDocumentsService,
    private readonly payroll: PayrollService,
    private readonly payments: PayrollPaymentsService,
    private readonly profiles: PersonProfileService,
  ) {}

  @Get('/expiring-documents')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'People documents that expired or expire within N days' })
  @ApiResponse({ status: 200, type: ExpiringDocumentsDTO })
  findExpiring(@Query() query: ExpiringDocumentsQueryDTO): Promise<ExpiringDocumentsDTO> {
    return this.expiringDocuments.find(query.days);
  }

  @Get('/payroll')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'Monthly payroll sheet from salaries, work days and commissions' })
  @ApiResponse({ status: 200, type: PayrollDTO })
  runPayroll(@Query() query: PayrollQueryDTO): Promise<PayrollDTO> {
    return this.payroll.run(query.month);
  }

  @Post('/work-days')
  @RequirePermission('hr', 'edit')
  @ApiOperation({ summary: 'Record a worked day for a person with a salary' })
  async recordWorkDay(@Body() dto: RecordWorkDayDTO, @AuthUser() user: { email?: string }) {
    const saved = await this.payroll.recordWorkDay(dto, user?.email);
    return { id: saved.id };
  }

  @Post('/commissions')
  @RequirePermission('hr', 'edit')
  @ApiOperation({ summary: 'Record a commission for a person with a salary' })
  async recordCommission(@Body() dto: RecordCommissionDTO, @AuthUser() user: { email?: string }) {
    const saved = await this.payroll.recordCommission(dto, user?.email);
    return { id: saved.id };
  }

  @Post('/payroll/payments')
  @RequirePermission('hr', 'edit')
  @ApiOperation({ summary: 'Pay salary from the treasury (journal entry)' })
  async paySalary(@Body() dto: PayrollMoneyDTO, @AuthUser() user: { email?: string }) {
    const saved = await this.payments.pay(dto, user?.email);
    return { id: saved.id, transactionId: saved.transactionId };
  }

  @Post('/payroll/deductions')
  @RequirePermission('hr', 'edit')
  @ApiOperation({ summary: 'Deduct a penalty or discount from a month' })
  async deduct(@Body() dto: PayrollMoneyDTO, @AuthUser() user: { email?: string }) {
    const saved = await this.payments.deduct(dto, user?.email);
    return { id: saved.id };
  }

  @Delete('/payroll/deductions/:id')
  @RequirePermission('hr', 'edit')
  @ApiOperation({ summary: 'Remove a deduction' })
  async removeDeduction(
    @Param('id', ParseIntPipe) id: number,
    @AuthUser() user: { email?: string },
  ): Promise<void> {
    await this.payments.removeDeduction(id, user?.email);
  }

  @Post('/payroll/loan-repayments')
  @RequirePermission('hr', 'edit')
  @ApiOperation({ summary: 'Settle part of a loan from a month of pay (journal entry)' })
  async repayLoan(@Body() dto: PayrollMoneyDTO, @AuthUser() user: { email?: string }) {
    const saved = await this.payments.repayLoan(dto, user?.email);
    return { id: saved.id, transactionId: saved.transactionId };
  }

  @Post('/loans')
  @RequirePermission('hr', 'create')
  @ApiOperation({ summary: 'Give a loan (سلفة) from the treasury (journal entry)' })
  async grantLoan(@Body() dto: GrantLoanDTO, @AuthUser() user: { email?: string }) {
    const saved = await this.payments.grantLoan(dto, user?.email);
    return { id: saved.id, transactionId: saved.transactionId };
  }

  @Get('/payroll/entries')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'Payments, deductions and repayments of one person and month' })
  entries(@Query('userId', ParseIntPipe) userId: number, @Query('month') month: string) {
    return this.payments.history(userId, month);
  }

  @Get('/people/:id')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'A person with salary setup, loan balance and the full salary log' })
  @ApiResponse({ status: 200, type: PersonProfileDTO })
  person(@Param('id', ParseIntPipe) id: number): Promise<PersonProfileDTO> {
    return this.profiles.get(id);
  }
}
