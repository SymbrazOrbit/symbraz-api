import { IsArray, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { OrganizationMemberRole } from '../enums/organization-member-role.enum';
import { PermissionVerb } from '../../common/enums/permission-verb.enum';

export class InviteMemberDto {
  @IsUUID()
  userId: string;

  @IsEnum(OrganizationMemberRole)
  role: OrganizationMemberRole;

  @IsOptional()
  @IsArray()
  @IsEnum(PermissionVerb, { each: true })
  permissions?: PermissionVerb[];
}
