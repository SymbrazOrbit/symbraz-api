import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OrganizationService } from './organization.service';
import { CreateOrganizationDto } from './dtos/create-organization.dto';
import { UpdateOrganizationDto } from './dtos/update-organization.dto';
import { InviteMemberDto } from './dtos/invite-member.dto';
import { UpdateMemberRoleDto } from './dtos/update-member-role.dto';
import { SubmitVerificationDocumentDto } from './dtos/submit-verification-document.dto';
import { ReviewVerificationDto } from './dtos/review-verification.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { OrganizationRoleGuard } from './guards/organization-role.guard';
import { RequireOrgPermission } from './decorators/require-org-permission.decorator';
import { PermissionVerb } from '../common/enums/permission-verb.enum';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';
import { Organization } from './entities/organization.entity';
import { OrganizationMember } from './entities/organization-member.entity';
import { OrganizationVerification } from './entities/organization-verification.entity';

@ApiTags('Organizations')
@ApiBearerAuth('access-token')
@Controller('organizations')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Post()
  @ApiOperation({
    summary: 'Create an organization',
    description:
      'Caller becomes the OWNER automatically. slug is server-generated from name.',
  })
  @ApiCreatedResponse({ type: Organization })
  create(
    @Body() dto: CreateOrganizationDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.organizationService.createOrganization(dto, user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an organization by id' })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiOkResponse({ type: Organization })
  @ApiResponse({
    status: 404,
    description: 'Organization not found',
    type: ErrorResponseDto,
  })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizationService.getById(id);
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get an organization by slug' })
  @ApiParam({
    name: 'slug',
    description: 'Server-generated slug, e.g. symbraz-labs',
  })
  @ApiOkResponse({ type: Organization })
  @ApiResponse({
    status: 404,
    description: 'Organization not found',
    type: ErrorResponseDto,
  })
  getBySlug(@Param('slug') slug: string) {
    return this.organizationService.getBySlug(slug);
  }

  @UseGuards(OrganizationRoleGuard)
  @RequireOrgPermission(PermissionVerb.EDIT)
  @Patch(':id')
  @ApiOperation({
    summary: 'Update an organization',
    description:
      'Requires EDIT permission: OWNER/ADMIN members, or a MEMBER holding the EDIT verb.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiOkResponse({ type: Organization })
  @ApiResponse({
    status: 403,
    description: 'Not an active member, or missing EDIT permission',
    type: ErrorResponseDto,
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.organizationService.updateOrganization(id, dto);
  }

  @UseGuards(OrganizationRoleGuard)
  @RequireOrgPermission()
  @Get(':id/members')
  @ApiOperation({
    summary: 'List organization members',
    description:
      'Requires active membership in the org, no specific permission verb needed.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiOkResponse({ type: OrganizationMember, isArray: true })
  @ApiResponse({
    status: 403,
    description: 'Not an active member of this organization',
    type: ErrorResponseDto,
  })
  listMembers(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizationService.listMembers(id);
  }

  @UseGuards(OrganizationRoleGuard)
  @RequireOrgPermission(PermissionVerb.ASSIGN)
  @Post(':id/members')
  @ApiOperation({
    summary: 'Invite a user to the organization',
    description:
      'Requires ASSIGN permission: OWNER/ADMIN members, or a MEMBER holding the ASSIGN verb.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiCreatedResponse({ type: OrganizationMember })
  @ApiResponse({
    status: 409,
    description: 'User already a member or has a pending invite',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Not an active member, or missing ASSIGN permission',
    type: ErrorResponseDto,
  })
  inviteMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.organizationService.inviteMember(id, dto, user.id);
  }

  @Patch(':id/members/:memberId/accept')
  @ApiOperation({
    summary: 'Accept a pending invite',
    description:
      'Callable only by the invited user themselves, no org-permission check applies.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiParam({
    name: 'memberId',
    description: 'OrganizationMember row UUID (from the invite response)',
  })
  @ApiOkResponse({ type: OrganizationMember })
  @ApiResponse({
    status: 409,
    description: 'This invite does not belong to the current user',
    type: ErrorResponseDto,
  })
  acceptInvite(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.organizationService.acceptInvite(memberId, user.id);
  }

  @UseGuards(OrganizationRoleGuard)
  @RequireOrgPermission(PermissionVerb.ASSIGN)
  @Patch(':id/members/:memberId')
  @ApiOperation({
    summary: "Update a member's role or permissions",
    description: 'Requires ASSIGN permission.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiParam({ name: 'memberId', description: 'OrganizationMember row UUID' })
  @ApiOkResponse({ type: OrganizationMember })
  updateMemberRole(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.organizationService.updateMemberRole(memberId, dto);
  }

  @UseGuards(OrganizationRoleGuard)
  @RequireOrgPermission(PermissionVerb.DELETE)
  @Delete(':id/members/:memberId')
  @ApiOperation({
    summary: 'Remove a member from the organization',
    description:
      'Requires DELETE permission. Soft removal, sets status to removed rather than deleting the row.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiParam({ name: 'memberId', description: 'OrganizationMember row UUID' })
  @ApiOkResponse({ type: OrganizationMember })
  removeMember(@Param('memberId', ParseUUIDPipe) memberId: string) {
    return this.organizationService.removeMember(memberId);
  }

  @UseGuards(OrganizationRoleGuard)
  @RequireOrgPermission()
  @Get(':id/verifications')
  @ApiOperation({
    summary: 'List KYB verification documents',
    description:
      'Requires active membership in the org, no specific permission verb needed.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiOkResponse({ type: OrganizationVerification, isArray: true })
  listVerifications(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizationService.listVerificationDocuments(id);
  }

  @UseGuards(OrganizationRoleGuard)
  @RequireOrgPermission(PermissionVerb.CREATE)
  @Post(':id/verifications')
  @ApiOperation({
    summary: 'Submit a KYB verification document',
    description:
      'Requires CREATE permission. One row per submission, resubmission after rejection creates a new row rather than overwriting.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiCreatedResponse({ type: OrganizationVerification })
  submitVerification(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitVerificationDocumentDto,
  ) {
    return this.organizationService.submitVerificationDocument(id, dto);
  }

  @Patch(':id/verifications/:verificationId/review')
  @ApiOperation({
    summary: 'Review (approve/reject) a KYB verification document',
    description:
      'NOT protected by org-membership RBAC. This is meant to be a platform Compliance Officer ' +
      'action and currently has no access control at all beyond a valid access token, ' +
      'a PlatformRoleGuard is pending the Admin module. Do not expose this to org members in ' +
      'the frontend yet.',
  })
  @ApiParam({ name: 'id', description: 'Organization UUID' })
  @ApiParam({
    name: 'verificationId',
    description: 'OrganizationVerification row UUID',
  })
  @ApiOkResponse({ type: OrganizationVerification })
  @ApiResponse({
    status: 400,
    description: 'status must be "verified" or "rejected"',
    type: ErrorResponseDto,
  })
  reviewVerification(
    @Param('verificationId', ParseUUIDPipe) verificationId: string,
    @Body() dto: ReviewVerificationDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.organizationService.reviewVerificationDocument(
      verificationId,
      user.id,
      dto,
    );
  }
}
