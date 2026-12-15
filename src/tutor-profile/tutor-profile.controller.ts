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
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TutorProfileService } from './tutor-profile.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { UpdateTutorProfileDto } from './dtos/update-tutor-profile.dto';
import { CreateEducationDto } from './dtos/create-education.dto';
import { CreateWorkExperienceDto } from './dtos/create-work-experience.dto';
import { CreatePortfolioItemDto } from './dtos/create-portfolio-item.dto';
import { TutorProfile } from './entities/tutor-profile.entity';
import { TutorEducation } from './entities/tutor-education.entity';
import { TutorCertification } from './entities/tutor-certification.entity';
import { TutorWorkExperience } from './entities/tutor-work-experience.entity';
import { TutorPortfolioItem } from './entities/tutor-portfolio-item.entity';
import { TutorKyc } from './entities/tutor-kyc.entity';
import { CreateCertificationDto } from './dtos/create-certification.dto';
import { SubmitTutorKycDocumentDto } from './dtos/submit-tutor-kyc-document.dto';
import { ReviewTutorKycDto } from './dtos/review-tutor-kyc.dto';
import {
  ApiStandardArrayResponse,
  ApiStandardResponse,
} from 'src/common/decorators/api-standard-response.decorator';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';
import { PlatformRoleGuard } from '../admin/guards/platform-role.guard';
import { RequireAdminRole } from '../admin/decorators/require-admin-role.decorator';
import { AdminRole } from '../admin/enums/admin-role.enum';
import { TutorProfileCreationResponseDto } from './dtos/tutor-profile-creation-response.dto';
import { Public } from '../common/decorators/public.decorator';
import { TutorProfilePublicResponseDto } from './dtos/tutor-profile-public-response.dto';

@ApiTags('Tutor Profile')
@ApiBearerAuth('access-token')
@Controller('tutor-profiles')
export class TutorProfileController {
  constructor(private readonly tutorProfileService: TutorProfileService) {}

  @Post('me')
  @ApiOperation({
    summary: "Create (or fetch) the current user's tutor profile",
    description:
      'Also grants the TUTOR role. Note: KYC gating (mandatory before receiving ' +
      'payment, offering services, or appearing in search) is enforced through ' +
      'document submission and admin review, see the KYC document endpoints. ' +
      'Returns fresh accessToken/refreshToken reflecting the newly granted role, ' +
      'the frontend should replace its stored tokens with these.',
  })
  @ApiStandardResponse(TutorProfileCreationResponseDto, 201)
  createOrGetMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.tutorProfileService.createOrGetMyProfile(user.id);
  }

  @Get('me')
  @ApiOperation({
    summary: "Get the current user's tutor profile (top-level fields only)",
  })
  @ApiStandardResponse(TutorProfile)
  getMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.tutorProfileService.getByUserId(user.id);
  }

  @Public()
  @Get(':id/full')
  @ApiOperation({
    summary:
      'Get a tutor profile by id, with education/certs/work/portfolio included',
  })
  @ApiStandardResponse(TutorProfilePublicResponseDto)
  getFullProfileById(@Param('id', ParseUUIDPipe) id: string) {
    return this.tutorProfileService.getPublicProfileById(id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update top-level tutor profile fields' })
  @ApiStandardResponse(TutorProfile)
  updateMyProfile(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateTutorProfileDto,
  ) {
    return this.tutorProfileService.updateMyProfile(user.id, dto);
  }

  @Post('me/education')
  @ApiOperation({ summary: 'Add an education entry' })
  @ApiStandardResponse(TutorEducation, 201)
  addEducation(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateEducationDto,
  ) {
    return this.tutorProfileService.addEducation(user.id, dto);
  }

  @Get('me/education')
  @ApiOperation({ summary: "List the current user's education entries" })
  @ApiStandardArrayResponse(TutorEducation)
  listMyEducation(@CurrentUser() user: ICurrentUser) {
    return this.tutorProfileService.listMyEducation(user.id);
  }

  @Delete('education/:id')
  @ApiOperation({
    summary: 'Remove an education entry',
    description:
      "The entry must belong to the current user's tutor profile; otherwise a 403 is returned.",
  })
  @ApiResponse({
    status: 403,
    description: 'You do not own the tutor profile this entry belongs to',
  })
  removeEducation(
    @CurrentUser() user: ICurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tutorProfileService.removeEducation(id, user.id);
  }

  @Post('me/certifications')
  @ApiOperation({ summary: 'Add a certification entry' })
  @ApiStandardResponse(TutorCertification, 201)
  addCertification(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateCertificationDto,
  ) {
    return this.tutorProfileService.addCertification(user.id, dto);
  }

  @Get('me/certifications')
  @ApiOperation({ summary: "List the current user's certification entries" })
  @ApiStandardArrayResponse(TutorCertification)
  listMyCertifications(@CurrentUser() user: ICurrentUser) {
    return this.tutorProfileService.listMyCertifications(user.id);
  }

  @Delete('certifications/:id')
  @ApiOperation({
    summary: 'Remove a certification entry',
    description:
      "The entry must belong to the current user's tutor profile; otherwise a 403 is returned.",
  })
  @ApiResponse({
    status: 403,
    description: 'You do not own the tutor profile this entry belongs to',
  })
  removeCertification(
    @CurrentUser() user: ICurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tutorProfileService.removeCertification(id, user.id);
  }

  @Post('me/work-experience')
  @ApiOperation({ summary: 'Add a work experience entry' })
  @ApiStandardResponse(TutorWorkExperience, 201)
  addWorkExperience(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateWorkExperienceDto,
  ) {
    return this.tutorProfileService.addWorkExperience(user.id, dto);
  }

  @Get('me/work-experience')
  @ApiOperation({ summary: "List the current user's work experience entries" })
  @ApiStandardArrayResponse(TutorWorkExperience)
  listMyWorkExperience(@CurrentUser() user: ICurrentUser) {
    return this.tutorProfileService.listMyWorkExperience(user.id);
  }

  @Delete('work-experience/:id')
  @ApiOperation({
    summary: 'Remove a work experience entry',
    description:
      "The entry must belong to the current user's tutor profile; otherwise a 403 is returned.",
  })
  @ApiResponse({
    status: 403,
    description: 'You do not own the tutor profile this entry belongs to',
  })
  removeWorkExperience(
    @CurrentUser() user: ICurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tutorProfileService.removeWorkExperience(id, user.id);
  }

  @Post('me/portfolio')
  @ApiOperation({ summary: 'Add a portfolio item' })
  @ApiStandardResponse(TutorPortfolioItem, 201)
  addPortfolioItem(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreatePortfolioItemDto,
  ) {
    return this.tutorProfileService.addPortfolioItem(user.id, dto);
  }

  @Get('me/portfolio')
  @ApiOperation({ summary: "List the current user's portfolio items" })
  @ApiStandardArrayResponse(TutorPortfolioItem)
  listMyPortfolioItems(@CurrentUser() user: ICurrentUser) {
    return this.tutorProfileService.listMyPortfolioItems(user.id);
  }

  @Delete('portfolio/:id')
  @ApiOperation({
    summary: 'Remove a portfolio item',
    description:
      "The item must belong to the current user's tutor profile; otherwise a 403 is returned.",
  })
  @ApiResponse({
    status: 403,
    description: 'You do not own the tutor profile this item belongs to',
  })
  removePortfolioItem(
    @CurrentUser() user: ICurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tutorProfileService.removePortfolioItem(id, user.id);
  }

  @Post('me/kyc-documents')
  @ApiOperation({
    summary: 'Submit a KYC document for the current tutor',
    description:
      'One row per submission; resubmitting after a rejection creates a new row ' +
      'rather than overwriting. The tutor becomes KYC verified only once every ' +
      'required document type (government ID, selfie/liveness, proof of address, tax info) ' +
      'has been reviewed as verified, which gates listing publication, search visibility, ' +
      'and escrow payment release.',
  })
  @ApiStandardResponse(TutorKyc, 201)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Validation failed for the document type or URL',
  })
  submitKycDocument(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: SubmitTutorKycDocumentDto,
  ) {
    return this.tutorProfileService.submitKycDocument(user.id, dto);
  }

  @Get('me/kyc-documents')
  @ApiOperation({
    summary: "List the current tutor's KYC document submissions",
    description:
      'Returns every submission with its review status, so the tutor can see which ' +
      'documents still need attention and resubmit rejected ones.',
  })
  @ApiStandardArrayResponse(TutorKyc)
  listMyKycDocuments(@CurrentUser() user: ICurrentUser) {
    return this.tutorProfileService.listMyKycDocuments(user.id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.COMPLIANCE_ADMIN, AdminRole.OPERATIONS_ADMIN)
  @Get('kyc-documents/pending')
  @ApiOperation({
    summary: 'List pending tutor KYC documents for the review queue',
    description:
      'Admin review queue mirroring the organization KYB flow. Only compliance and ' +
      'operations administrators can see documents that are still awaiting review.',
  })
  @ApiStandardArrayResponse(TutorKyc)
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'The caller does not hold the required admin role',
  })
  listPendingKycDocuments() {
    return this.tutorProfileService.listPendingKycDocuments();
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.COMPLIANCE_ADMIN, AdminRole.OPERATIONS_ADMIN)
  @Patch('kyc-documents/:id/review')
  @ApiOperation({
    summary:
      'Review a tutor KYC document. COMPLIANCE_ADMIN or OPERATIONS_ADMIN.',
    description:
      'Verifying a document only grants the tutor KYC verification once every ' +
      'required document type has been verified. Rejecting a document immediately ' +
      'marks the tutor as not KYC verified and removes them from search and payment ' +
      'eligibility until a corrected document is approved.',
  })
  @ApiParam({
    name: 'id',
    description: 'TutorKyc row UUID (from the pending review queue)',
  })
  @ApiStandardResponse(TutorKyc)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Review status must be either "verified" or "rejected"',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'The caller does not hold the required admin role',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'The KYC document does not exist',
  })
  reviewKycDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewTutorKycDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.tutorProfileService.reviewKycDocument(id, user.id, dto);
  }
}
