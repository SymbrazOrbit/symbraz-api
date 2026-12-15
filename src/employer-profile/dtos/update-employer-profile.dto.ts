import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { AccountType } from '../../common/enums/account-type.enum';

export class UpdateEmployerProfileDto {
  @ApiProperty({
    enum: AccountType,
    required: false,
    description:
      "Use 'organization' for an organization account or 'individual' for a personal employer account.",
  })
  @IsOptional()
  @IsEnum(AccountType)
  accountType?: AccountType;

  @ApiProperty({
    required: false,
    description:
      'Required when accountType is organization unless one is already linked. Must be an org the caller owns or is an active member of, enforced at the service layer. Company details live on Organization and are edited through PATCH /organizations/:id.',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiProperty({
    type: [String],
    required: false,
    example: ['AI Engineers', 'Public Speakers'],
    description:
      'The only profile field individual employers edit. Company fields are not accepted by this endpoint.',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  hiringInterests?: string[];
}
