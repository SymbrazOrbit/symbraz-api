import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional } from 'class-validator';
import { OrganizationMemberRole } from '../enums/organization-member-role.enum';
import { PermissionVerb } from '../../common/enums/permission-verb.enum';

export class UpdateMemberRoleDto {
  @ApiProperty({ enum: OrganizationMemberRole, required: false })
  @IsOptional()
  @IsEnum(OrganizationMemberRole)
  role?: OrganizationMemberRole;

  @ApiProperty({ enum: PermissionVerb, isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @IsEnum(PermissionVerb, { each: true })
  permissions?: PermissionVerb[];
}
