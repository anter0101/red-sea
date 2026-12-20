import { ApiProperty } from '@nestjs/swagger';

export type LogKind =
  'PAYMENT' | 'DEDUCTION' | 'LOAN_REPAYMENT' | 'LOAN' | 'WORK_DAY' | 'COMMISSION';

export class PersonLogItemDTO {
  @ApiProperty() kind: LogKind;
  @ApiProperty({ example: '2026-12-21' }) date: string;
  @ApiProperty({ required: false, example: '2026-12' }) month?: string;
  @ApiProperty({ description: 'Zero for work days' }) amount: number;
  @ApiProperty({ required: false }) note?: string;
  @ApiProperty({ required: false, description: 'Accounting entry code, when money moved' })
  transactionCode?: string;
  @ApiProperty({ required: false }) transactionId?: number;
  @ApiProperty({ required: false }) entryId?: number;
}

export class PersonProfileDTO {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty({ required: false }) email?: string;
  @ApiProperty() role: string;
  @ApiProperty({ required: false }) status?: string;
  @ApiProperty({ required: false }) branchId?: number;
  @ApiProperty({ required: false }) branchName?: string;
  @ApiProperty({ required: false }) salaryType?: string;
  @ApiProperty({ required: false }) salaryAmount?: number;
  @ApiProperty({ required: false }) dailyWorkPrice?: number;
  @ApiProperty() loanOutstanding: number;
  @ApiProperty() totalPaid: number;
  @ApiProperty() totalLoans: number;
  @ApiProperty() totalDeductions: number;
  @ApiProperty({ type: [PersonLogItemDTO] }) log: PersonLogItemDTO[];
}
