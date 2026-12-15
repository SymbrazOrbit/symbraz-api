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
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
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
import { Dispute } from './entities/dispute.entity';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';
import { ApiStandardResponse } from '../common/decorators/api-standard-response.decorator';
import { ApiStandardArrayResponse } from '../common/decorators/api-standard-response.decorator';
import { AdminUserResponseDto } from '../user/dtos/admin-user-response.dto';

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
  @ApiOperation({ summary: 'Get a user by id (admin view)' })
  @ApiStandardResponse(AdminUserResponseDto)
  getUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getUser(id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.OPERATIONS_ADMIN, AdminRole.SECURITY_ADMIN)
  @Patch('users/:id/suspend')
  @ApiOperation({ summary: 'Suspend a user' })
  @ApiStandardResponse(AdminUserResponseDto)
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
  @ApiOperation({ summary: 'Reactivate a suspended user' })
  @ApiStandardResponse(AdminUserResponseDto)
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
  @ApiOperation({
    summary: 'File a dispute',
    description:
      'Any authenticated user can file a dispute against a booking or contract they are a party to. ' +
      'The caller must be the learner or tutor on a booking, or the employer or expert on a contract. ' +
      'Creates one dispute record, pauses the linked escrow, and marks the related booking or milestone ' +
      'and contract as disputed in a single transaction. Bookings may only be disputed while confirmed, ' +
      'in progress, or completed within the configured dispute window (default 7 days).',
  })
  @ApiStandardResponse(Dispute, 201)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Validation failed, the booking is not in a disputable state, the completed booking dispute window has expired, ' +
      'or the escrow hold does not belong to the referenced entity',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description:
      'The caller is not a party to the referenced booking or contract',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'The referenced booking or contract does not exist',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'An open dispute already exists for the referenced booking or contract',
  })
  createDispute(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateDisputeDto,
  ) {
    return this.service.createDispute(user.id, dto);
  }

  @Get('disputes/me')
  @ApiOperation({
    summary: 'List disputes raised by the current user',
    description:
      'Returns every dispute the authenticated user has raised, including its current status, ' +
      'resolution outcome, and linked booking or contract.',
  })
  @ApiStandardArrayResponse(Dispute)
  listMyDisputes(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyDisputes(user.id);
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
  @ApiOperation({
    summary: 'Resolve a dispute',
    description:
      'Resolves an open dispute by releasing escrow to the payee or refunding the payer, ' +
      'then reconciles the status of the related entity: a booking is marked completed or ' +
      'cancelled, and a milestone is marked paid or cancelled, matching the resolution direction.',
  })
  @ApiStandardResponse(Dispute, 200)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Validation failed, the dispute is already resolved, or the related booking or milestone is already in a final state',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'The caller does not hold the required admin role',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'The dispute does not exist',
  })
  resolveDispute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveDisputeDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.resolveDispute(id, dto.resolution, dto.notes, user.id);
  }
}
