import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RoleDTO {
  @ApiProperty({ example: 7 })
  id: number;

  @ApiProperty({ example: 'محاسب' })
  name: string;

  @ApiProperty({ example: 'Accountant', required: false })
  description?: string;

  @ApiProperty({ description: 'System roles cannot be renamed or deleted' })
  isSystem: boolean;

  @ApiProperty({
    description: 'Permission keys, `<module>:<action>`',
    example: ['trips:view', 'billing:create'],
    type: [String],
  })
  permissions: string[];

  @ApiProperty({ description: 'Users assigned to this role' })
  userCount: number;
}

export class CreateRoleDTO {
  @ApiProperty({ example: 'محاسب' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiProperty({
    description: 'Permission keys, `<module>:<action>`',
    example: ['trips:view', 'billing:create'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  permissions: string[];
}

export class UpdateRoleDTO extends PartialType(CreateRoleDTO) {}
