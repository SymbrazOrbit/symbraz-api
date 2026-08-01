import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { AccountType } from '../../common/enums/account-type.enum';

export class UpdateEmployerProfileDto {
  @ApiProperty({ enum: AccountType, required: false })
  @IsOptional()
  @IsEnum(AccountType)
  accountType?: AccountType;

  @ApiProperty({
    required: false,
    description:
      'Required when accountType is organization. Must be an org the caller owns or is an active member of, enforced at the service layer.',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiProperty({
    type: [String],
    required: false,
    example: ['AI Engineers', 'Public Speakers'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  hiringInterests?: string[];
}
