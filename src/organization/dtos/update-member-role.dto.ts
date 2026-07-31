import { IsArray, IsEnum, IsOptional } from 'class-validator';
import { OrganizationMemberRole } from '../enums/organization-member-role.enum';
import { PermissionVerb } from '../../common/enums/permission-verb.enum';

export class UpdateMemberRoleDto {
  @IsOptional()
  @IsEnum(OrganizationMemberRole)
  role?: OrganizationMemberRole;

  @IsOptional()
  @IsArray()
  @IsEnum(PermissionVerb, { each: true })
  permissions?: PermissionVerb[];
}