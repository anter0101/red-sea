import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { CheckPaperDTO } from '../../treasury/dtos/treasury.dto';
import { MoneyMethod } from '../../treasury/treasury.enums';

export class CollectInvoicesDTO {
  @ApiProperty({ type: [Number] })
  @IsArray()
  @ArrayMinSize(1, { message: 'اختار فاتورة واحدة على الأقل' })
  @ArrayMaxSize(100)
  @Type(() => Number)
  @IsInt({ each: true })
  invoiceIds: number[];

  @ApiProperty({ enum: MoneyMethod })
  @IsEnum(MoneyMethod)
  method: MoneyMethod;

  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ description: 'Required for a bank transfer' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bankAccountId?: number;

  @ApiPropertyOptional({ description: 'Required when collecting by check' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CheckPaperDTO)
  check?: CheckPaperDTO;
}
