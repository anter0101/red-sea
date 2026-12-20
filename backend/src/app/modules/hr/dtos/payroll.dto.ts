import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator';

export class PayrollQueryDTO {
  @ApiProperty({ example: '2026-12', description: 'Month as YYYY-MM' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month must be YYYY-MM' })
  month: string;
}

export class PayrollRowDTO {
  @ApiProperty() userId: number;
  @ApiProperty() name: string;
  @ApiProperty({ required: false }) branchId?: number;
  @ApiProperty({ required: false }) salaryType?: string;
  @ApiProperty() workDays: number;
  @ApiProperty() base: number;
  @ApiProperty() workDaysPay: number;
  @ApiProperty() commissions: number;
  @ApiProperty() total: number;
  @ApiProperty({ description: 'Penalties and discounts this month' }) deductions: number;
  @ApiProperty({ description: 'Total after deductions' }) net: number;
  @ApiProperty({ description: 'Cash paid this month' }) paid: number;
  @ApiProperty({ description: 'Loan settled from this month' }) loanRepaid: number;
  @ApiProperty({ description: 'Still to settle' }) remaining: number;
  @ApiProperty({ enum: ['UNPAID', 'PARTIAL', 'PAID'] }) payStatus: string;
  @ApiProperty({ description: 'Loans given minus loan repaid, all months' })
  loanOutstanding: number;
  @ApiProperty({ required: false }) note?: string;
}

export class PayrollDTO {
  @ApiProperty() month: string;
  @ApiProperty({ type: [PayrollRowDTO] }) rows: PayrollRowDTO[];
  @ApiProperty() grandTotal: number;
}

export class RecordWorkDayDTO {
  @ApiProperty() @Type(() => Number) @IsInt() userId: number;
  @ApiProperty({ example: '2026-12-21' }) @IsDateString() workDate: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() notes?: string;
}

export class RecordCommissionDTO {
  @ApiProperty() @Type(() => Number) @IsInt() userId: number;
  @ApiProperty({ example: 150 }) @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @ApiProperty({ example: '2026-12-21' }) @IsDateString() commissionDate: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() notes?: string;
}

export class PayrollMoneyDTO {
  @ApiProperty() @Type(() => Number) @IsInt() userId: number;
  @ApiProperty({ example: '2026-12' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month must be YYYY-MM' })
  month: string;
  @ApiProperty({ example: 1500 }) @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @ApiProperty({ required: false }) @IsOptional() @IsString() note?: string;
}

export class GrantLoanDTO {
  @ApiProperty() @Type(() => Number) @IsInt() userId: number;
  @ApiProperty({ example: 2000 }) @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @ApiProperty({ example: '2026-12-21' }) @IsDateString() loanDate: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() note?: string;
}
