import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import type { ExpiryState } from '../expiry.util';

export class ExpiringDocumentsQueryDTO {
  @ApiProperty({ required: false, example: 30, description: 'Window in days ahead (default 30)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}

export class ExpiringDocumentDTO {
  @ApiProperty() userId: number;
  @ApiProperty() name: string;
  @ApiProperty({ required: false }) email?: string;
  @ApiProperty({ description: 'System role of the person' }) role: string;
  @ApiProperty({
    description:
      'PERSONALID, DRIVERLICENSE, INSURANCE, ... (attachment types) or DRIVER_LICENSE_NUMBER',
  })
  documentType: string;
  @ApiProperty({ example: '2027-01-15' }) expiryDate: string;
  @ApiProperty({ description: 'Negative when already expired' }) daysLeft: number;
  @ApiProperty({ enum: ['EXPIRED', 'SOON'] }) state: ExpiryState;
}

export class ExpiringDocumentsDTO {
  @ApiProperty({ type: [ExpiringDocumentDTO] }) items: ExpiringDocumentDTO[];
  @ApiProperty() expired: number;
  @ApiProperty() soon: number;
  @ApiProperty() windowDays: number;
}
