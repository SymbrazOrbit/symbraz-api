import { ForbiddenException, Injectable } from '@nestjs/common';
import { TutorProfileCoreProvider } from './providers/tutor-profile-core.provider';
import { TutorEducationProvider } from './providers/tutor-education.provider';
import { TutorCertificationProvider } from './providers/tutor-certification.provider';
import { TutorWorkExperienceProvider } from './providers/tutor-work-experience.provider';
import { TutorPortfolioProvider } from './providers/tutor-portfolio.provider';
import { TutorKycProvider } from './providers/tutor-kyc.provider';
import { UserService } from '../user/user.service';
import { UserRole } from '../common/enums/user-role.enum';
import { UpdateTutorProfileDto } from './dtos/update-tutor-profile.dto';
import { CreateEducationDto } from './dtos/create-education.dto';
import { CreateWorkExperienceDto } from './dtos/create-work-experience.dto';
import { CreatePortfolioItemDto } from './dtos/create-portfolio-item.dto';
import { SubmitTutorKycDocumentDto } from './dtos/submit-tutor-kyc-document.dto';
import { ReviewTutorKycDto } from './dtos/review-tutor-kyc.dto';
import { TutorProfile } from './entities/tutor-profile.entity';
import { TutorEducation } from './entities/tutor-education.entity';
import { TutorCertification } from './entities/tutor-certification.entity';
import { TutorWorkExperience } from './entities/tutor-work-experience.entity';
import { TutorPortfolioItem } from './entities/tutor-portfolio-item.entity';
import { TutorKyc } from './entities/tutor-kyc.entity';
import { TutorKycStatus } from './enums/tutor-kyc-status.enum';
import { CreateCertificationDto } from './dtos/create-certification.dto';
import { AuthService } from 'src/auth/auth.service';
import { IProfileCreationResult } from 'src/common/interfaces/profile-creation-result.interface';
import {
  toTutorProfilePublicResponse,
  type TutorProfilePublicResponseDto,
} from './dtos/tutor-profile-public-response.dto';

@Injectable()
export class TutorProfileService {
  constructor(
    private readonly coreProvider: TutorProfileCoreProvider,
    private readonly educationProvider: TutorEducationProvider,
    private readonly certificationProvider: TutorCertificationProvider,
    private readonly workExperienceProvider: TutorWorkExperienceProvider,
    private readonly portfolioProvider: TutorPortfolioProvider,
    private readonly kycProvider: TutorKycProvider,
    private readonly userService: UserService,
    private readonly authService: AuthService,
  ) {}

  async createOrGetMyProfile(
    userId: string,
  ): Promise<IProfileCreationResult<TutorProfile>> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);

    await this.userService.addRole(userId, UserRole.TUTOR);

    const { accessToken, refreshToken } =
      await this.authService.issueTokensForUser(userId);

    return { profile, accessToken, refreshToken };
  }

  async getByUserId(userId: string): Promise<TutorProfile> {
    return this.coreProvider.findByUserId(userId);
  }

  async getFullProfileById(id: string): Promise<TutorProfile> {
    return this.coreProvider.findByIdWithRelations(id);
  }

  /**
   * Public, unauthenticated view of a tutor's full profile (used by the
   * tutor detail page and anything else reachable before signup). Strips
   * the nested User entity down to display-safe fields - see
   * dtos/tutor-profile-public-response.dto.ts for why.
   */
  async getPublicProfileById(
    id: string,
  ): Promise<TutorProfilePublicResponseDto> {
    const profile = await this.coreProvider.findByIdWithRelations(id);
    return toTutorProfilePublicResponse(profile);
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateTutorProfileDto,
  ): Promise<TutorProfile> {
    return this.coreProvider.update(userId, dto);
  }

  async addEducation(
    userId: string,
    dto: CreateEducationDto,
  ): Promise<TutorEducation> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.educationProvider.create(profile.id, dto);
  }

  async listMyEducation(userId: string): Promise<TutorEducation[]> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.educationProvider.listByProfile(profile.id);
  }

  async removeEducation(id: string, userId: string): Promise<void> {
    return this.educationProvider.remove(id, userId);
  }

  async addCertification(
    userId: string,
    dto: CreateCertificationDto,
  ): Promise<TutorCertification> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.certificationProvider.create(profile.id, dto);
  }

  async listMyCertifications(userId: string): Promise<TutorCertification[]> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.certificationProvider.listByProfile(profile.id);
  }

  async removeCertification(id: string, userId: string): Promise<void> {
    return this.certificationProvider.remove(id, userId);
  }

  async addWorkExperience(
    userId: string,
    dto: CreateWorkExperienceDto,
  ): Promise<TutorWorkExperience> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.workExperienceProvider.create(profile.id, dto);
  }

  async listMyWorkExperience(userId: string): Promise<TutorWorkExperience[]> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.workExperienceProvider.listByProfile(profile.id);
  }

  async removeWorkExperience(id: string, userId: string): Promise<void> {
    return this.workExperienceProvider.remove(id, userId);
  }

  async addPortfolioItem(
    userId: string,
    dto: CreatePortfolioItemDto,
  ): Promise<TutorPortfolioItem> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.portfolioProvider.create(profile.id, dto);
  }

  async listMyPortfolioItems(userId: string): Promise<TutorPortfolioItem[]> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.portfolioProvider.listByProfile(profile.id);
  }

  async removePortfolioItem(id: string, userId: string): Promise<void> {
    return this.portfolioProvider.remove(id, userId);
  }

  async submitKycDocument(
    userId: string,
    dto: SubmitTutorKycDocumentDto,
  ): Promise<TutorKyc> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.kycProvider.submit(profile.id, dto);
  }

  async listMyKycDocuments(userId: string): Promise<TutorKyc[]> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);
    return this.kycProvider.listByTutor(profile.id);
  }

  async reviewKycDocument(
    kycDocumentId: string,
    reviewerId: string,
    dto: ReviewTutorKycDto,
  ): Promise<TutorKyc> {
    const kycDocument = await this.kycProvider.review(
      kycDocumentId,
      reviewerId,
      dto,
    );

    if (dto.status === TutorKycStatus.VERIFIED) {
      const allVerified =
        await this.kycProvider.areAllRequiredDocumentsVerified(
          kycDocument.tutorProfileId,
        );

      if (allVerified) {
        await this.coreProvider.markKycStatus(
          kycDocument.tutorProfileId,
          TutorKycStatus.VERIFIED,
        );
      }
    }

    if (dto.status === TutorKycStatus.REJECTED) {
      await this.coreProvider.markKycStatus(
        kycDocument.tutorProfileId,
        TutorKycStatus.REJECTED,
      );
    }

    return kycDocument;
  }

  async listPendingKycDocuments(): Promise<TutorKyc[]> {
    return this.kycProvider.listPending();
  }

  async isKycVerified(userId: string): Promise<boolean> {
    const profile = await this.coreProvider.findByUserIdOrNull(userId);
    return profile ? profile.kycStatus === TutorKycStatus.VERIFIED : false;
  }

  async assertKycVerified(userId: string, message: string): Promise<void> {
    if (!(await this.isKycVerified(userId))) {
      throw new ForbiddenException(message);
    }
  }
}