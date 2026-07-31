import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { OrganizationService } from './organization.service';
import { CreateOrganizationDto } from './dtos/create-organization.dto';
import { UpdateOrganizationDto } from './dtos/update-organization.dto';
import { InviteMemberDto } from './dtos/invite-member.dto';
import { UpdateMemberRoleDto } from './dtos/update-member-role.dto';
import { SubmitVerificationDocumentDto } from './dtos/submit-verification-document.dto';
import { ReviewVerificationDto } from './dtos/review-verification.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';

@Controller('organizations')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Post()
  create(@Body() dto: CreateOrganizationDto, @CurrentUser() user: ICurrentUser) {
    return this.organizationService.createOrganization(dto, user.id);
  }

  @Get(':id')
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizationService.getById(id);
  }

  @Get('slug/:slug')
  getBySlug(@Param('slug') slug: string) {
    return this.organizationService.getBySlug(slug);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOrganizationDto) {
    return this.organizationService.updateOrganization(id, dto);
  }

  @Get(':id/members')
  listMembers(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizationService.listMembers(id);
  }

  @Post(':id/members')
  inviteMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.organizationService.inviteMember(id, dto, user.id);
  }

  @Patch(':id/members/:memberId/accept')
  acceptInvite(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.organizationService.acceptInvite(memberId, user.id);
  }

  @Patch(':id/members/:memberId')
  updateMemberRole(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.organizationService.updateMemberRole(memberId, dto);
  }

  @Delete(':id/members/:memberId')
  removeMember(@Param('memberId', ParseUUIDPipe) memberId: string) {
    return this.organizationService.removeMember(memberId);
  }

  @Get(':id/verifications')
  listVerifications(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizationService.listVerificationDocuments(id);
  }

  @Post(':id/verifications')
  submitVerification(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitVerificationDocumentDto,
  ) {
    return this.organizationService.submitVerificationDocument(id, dto);
  }

  @Patch(':id/verifications/:verificationId/review')
  reviewVerification(
    @Param('verificationId', ParseUUIDPipe) verificationId: string,
    @Body() dto: ReviewVerificationDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.organizationService.reviewVerificationDocument(verificationId, user.id, dto);
  }
}