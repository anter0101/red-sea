import { ApiProperty, OmitType } from '@nestjs/swagger';
import { UserDTO } from './user.dto';
import { NestedCreateContactDTO } from '../../contact/dtos/nested-create-contact.dto';
import { IsDateString, IsIn, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

/** Kinds of person HR can create; each gets its own profile record. */
export const USER_PROFILES = ['EMPLOYEE', 'DRIVER', 'DRIVER_ASSISTANT'] as const;
export type UserProfile = (typeof USER_PROFILES)[number];

export class CreateUserDTO extends OmitType(UserDTO, [
  'id',
  'updatedAt',
  'contacts',
  'password',
] as const) {
  @ApiProperty({
    example: 'StrongPassword123!',
    description: 'User password (write-only)',
    required: false,
  })
  @IsString()
  @IsOptional()
  password?: string;

  @ApiProperty({
    type: [NestedCreateContactDTO],
    required: false,
    description: 'Contacts for this user (userId assigned server-side)',
  })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => NestedCreateContactDTO)
  contacts?: NestedCreateContactDTO[];

  @ApiProperty({
    enum: USER_PROFILES,
    required: false,
    description: 'Also create an employee, driver or driver-assistant profile for this person',
  })
  @IsOptional()
  @IsIn(USER_PROFILES)
  profile?: UserProfile;

  @ApiProperty({ required: false, description: 'Required when profile is DRIVER' })
  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @ApiProperty({
    required: false,
    example: '2028-01-31',
    description: 'Required when profile is DRIVER',
  })
  @IsOptional()
  @IsDateString()
  licenseExpiryDate?: string;
}
