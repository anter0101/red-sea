import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginateDTO } from 'src/core/utils/paginate.dto';
import { CheckDirection, CheckKind, MoneyMethod, VoucherType } from '../treasury.enums';

/** transaction_lines.amount is numeric(12,2). */
const MAX_AMOUNT = 9_999_999_999.99;

export class CreateBankAccountDTO {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  bankName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  accountNumber: string;
}

/** Fields every voucher and manual check shares. */
export class MoneyDocumentDTO {
  @ApiProperty({ example: '2026-12-17' })
  @IsDateString()
  date: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'المبلغ لازم يكون أكبر من صفر' })
  @Max(MAX_AMOUNT)
  amount: number;

  @ApiProperty({ description: 'Payer, beneficiary, drawer or payee' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  partyName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  purpose: string;

  @ApiProperty({ description: 'Account X from the chart of accounts' })
  @Type(() => Number)
  @IsInt()
  counterAccountId: number;
}

export class CreateVoucherDTO extends MoneyDocumentDTO {
  @ApiProperty({ enum: VoucherType })
  @IsEnum(VoucherType)
  type: VoucherType;

  @ApiProperty({ enum: [MoneyMethod.CASH, MoneyMethod.BANK] })
  @IsIn([MoneyMethod.CASH, MoneyMethod.BANK])
  method: MoneyMethod;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bankAccountId?: number;
}

export class CheckPaperDTO {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  checkNumber: string;

  @ApiProperty({ enum: CheckKind })
  @IsEnum(CheckKind)
  kind: CheckKind;

  @ApiPropertyOptional({ description: 'Required for a post-dated check' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ description: 'Bank a received check is drawn on' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankName?: string;
}

export class CreateCheckDTO extends MoneyDocumentDTO {
  @ApiProperty({ enum: CheckDirection })
  @IsEnum(CheckDirection)
  direction: CheckDirection;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  checkNumber: string;

  @ApiProperty({ enum: CheckKind })
  @IsEnum(CheckKind)
  kind: CheckKind;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankName?: string;

  @ApiPropertyOptional({ description: 'Required for an issued check' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bankAccountId?: number;
}

export class SettleCheckDTO {
  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiProperty({ enum: [MoneyMethod.CASH, MoneyMethod.BANK] })
  @IsIn([MoneyMethod.CASH, MoneyMethod.BANK])
  method: MoneyMethod;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bankAccountId?: number;
}

export class QueryVoucherDTO extends PaginateDTO {
  @ApiPropertyOptional({ enum: VoucherType })
  @IsOptional()
  @IsEnum(VoucherType)
  type?: VoucherType;
}

export class QueryCheckDTO extends PaginateDTO {
  @ApiPropertyOptional({ enum: CheckDirection })
  @IsOptional()
  @IsEnum(CheckDirection)
  direction?: CheckDirection;
}
