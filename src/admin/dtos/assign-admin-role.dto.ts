import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUUID } from 'class-validator';
import { AdminRole } from '../enums/admin-role.enum';

export class AssignAdminRoleDto {
  @ApiProperty() 
  @IsUUID() 
  userId: string;

  @ApiProperty({ enum: AdminRole }) 
  @IsEnum(AdminRole) 
  role: AdminRole;
}