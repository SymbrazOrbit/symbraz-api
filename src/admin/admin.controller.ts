import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { PlatformRoleGuard } from './guards/platform-role.guard';
import { RequireAdminRole } from './decorators/require-admin-role.decorator';
import { AdminRole } from './enums/admin-role.enum';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { AssignAdminRoleDto } from './dtos/assign-admin-role.dto';
import { SuspendUserDto } from './dtos/suspend-user.dto';
import { CreateDisputeDto } from './dtos/create-dispute.dto';
import { ResolveDisputeDto } from './dtos/resolve-dispute.dto';

@ApiTags('Admin')
@ApiBearerAuth('access-token')
@Controller('admin')
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.SUPER_ADMIN)
  @Post('roles/assign')
  @ApiOperation({ summary: 'Grant an admin role to a user. SUPER_ADMIN only.' })
  assignRole(
    @Body() dto: AssignAdminRoleDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.assignAdminRole(dto.userId, dto.role, user.id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.SUPER_ADMIN)
  @Post('roles/revoke')
  revokeRole(
    @Body() dto: AssignAdminRoleDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.revokeAdminRole(dto.userId, dto.role, user.id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(
    AdminRole.CUSTOMER_SUPPORT_ADMIN,
    AdminRole.OPERATIONS_ADMIN,
  )
  @Get('users/:id')
  getUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getUser(id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.OPERATIONS_ADMIN, AdminRole.SECURITY_ADMIN)
  @Patch('users/:id/suspend')
  suspend(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SuspendUserDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.suspendUser(id, dto.reason, user.id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.OPERATIONS_ADMIN)
  @Patch('users/:id/reactivate')
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.reactivateUser(id, user.id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(
    AdminRole.SUPER_ADMIN,
    AdminRole.SECURITY_ADMIN,
    AdminRole.COMPLIANCE_ADMIN,
  )
  @Get('audit/:targetType/:targetId')
  getAudit(
    @Param('targetType') targetType: string,
    @Param('targetId', ParseUUIDPipe) targetId: string,
  ) {
    return this.service.getAuditTrail(targetType, targetId);
  }

  @Post('disputes')
  @ApiOperation({ summary: 'File a dispute. Any authenticated user.' })
  createDispute(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateDisputeDto,
  ) {
    return this.service.createDispute(user.id, dto);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.COMPLIANCE_ADMIN, AdminRole.OPERATIONS_ADMIN)
  @Get('disputes/open')
  listOpen() {
    return this.service.listOpenDisputes();
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.COMPLIANCE_ADMIN, AdminRole.OPERATIONS_ADMIN)
  @Patch('disputes/:id/assign')
  assignDispute(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.assignDispute(id, user.id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.COMPLIANCE_ADMIN, AdminRole.OPERATIONS_ADMIN)
  @Patch('disputes/:id/resolve')
  resolveDispute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveDisputeDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.resolveDispute(id, dto.resolution, dto.notes, user.id);
  }
}
