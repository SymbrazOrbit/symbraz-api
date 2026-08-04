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
import {
  ApiBearerAuth,
  ApiOperation,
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
import { CreateCertificationDto } from './dtos/create-certification.dto';
import {
  ApiStandardArrayResponse,
  ApiStandardResponse,
} from 'src/common/decorators/api-standard-response.decorator';

@ApiTags('Tutor Profile')
@ApiBearerAuth('access-token')
@Controller('tutor-profiles')
export class TutorProfileController {
  constructor(private readonly tutorProfileService: TutorProfileService) {}

  @Post('me')
  @ApiOperation({
    summary: "Create (or fetch) the current user's tutor profile",
    description:
      'Also grants the TUTOR role. Note: KYC gating ("mandatory before receiving payment, offering services, or appearing in search") is not enforced yet, no KYC module exists.',
  })
  @ApiStandardResponse(TutorProfile, 201)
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

  @Get(':id/full')
  @ApiOperation({
    summary:
      'Get a tutor profile by id, with education/certs/work/portfolio included',
  })
  @ApiStandardResponse(TutorProfile)
  getFullProfileById(@Param('id', ParseUUIDPipe) id: string) {
    return this.tutorProfileService.getFullProfileById(id);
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
}
