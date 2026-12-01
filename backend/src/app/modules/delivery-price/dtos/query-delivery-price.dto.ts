import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';

import { PaginateDTO } from 'src/core/utils/paginate.dto';

/** Without decorators the global whitelist pipe drops these filters and every client's prices come back. */
export class DeliveryPriceQueryDTO extends PaginateDTO {
  @ApiProperty({ required: false, example: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  clientId?: number;

  @ApiProperty({ required: false, example: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  areaId?: number;

  @ApiProperty({ required: false, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  priceTypeId?: number;
}
