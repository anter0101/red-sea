import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthUser, PermissionsGuard, RequirePermission } from 'src/core/security';
import { ExpiringDocumentsDTO, ExpiringDocumentsQueryDTO } from './dtos/expiring-documents.dto';
import {
  PayrollDTO,
  PayrollQueryDTO,
  RecordCommissionDTO,
  RecordWorkDayDTO,
} from './dtos/payroll.dto';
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
}
