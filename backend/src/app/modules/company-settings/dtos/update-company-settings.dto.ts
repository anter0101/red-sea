import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateCompanySettingsDTO {
  @ApiProperty({ example: 'البحر الاحمر لتجارة الاسمنت' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ example: '758-003-633' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  taxCard: string;

  @ApiProperty({ example: '220842' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  commercialRegister: string;

  @ApiPropertyOptional({
    example: 1001,
    description: 'Serial registered with the tax authority. Fixed after the first invoice uses it.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999_999_999)
  invoiceStartNumber?: number;
}
