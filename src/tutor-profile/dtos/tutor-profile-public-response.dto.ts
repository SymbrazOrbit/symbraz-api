import { ApiProperty } from '@nestjs/swagger';
import { TutorProfile } from '../entities/tutor-profile.entity';
import { TutorEducation } from '../entities/tutor-education.entity';
import { TutorCertification } from '../entities/tutor-certification.entity';
import { TutorWorkExperience } from '../entities/tutor-work-experience.entity';
import { TutorPortfolioItem } from '../entities/tutor-portfolio-item.entity';
import { TutorKycStatus } from '../enums/tutor-kyc-status.enum';
import { type ITeachingExperience } from '../interfaces/teaching-experience.interface';
import { type IConsultingExperience } from '../interfaces/consulting-experience.interface';
import { type IAvailabilitySchedule } from '../interfaces/availability-schedule.interface';
import { type IPricing } from '../interfaces/pricing.interface';

export class TutorProfilePublicUserDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ nullable: true, type: String })
  photoUrl: string | null;

  @ApiProperty({ nullable: true, type: String })
  bio: string | null;

  @ApiProperty({ nullable: true, type: String })
  country: string | null;

  @ApiProperty({ nullable: true, type: String })
  timezone: string | null;

  @ApiProperty({ nullable: true, type: String })
  headline: string | null;
}

export class TutorProfilePublicResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({ type: TutorProfilePublicUserDto })
  user: TutorProfilePublicUserDto;

  @ApiProperty({ nullable: true, type: String })
  headline: string | null;

  @ApiProperty()
  yearsExperience: number;

  @ApiProperty({ type: [String] })
  expertiseAreas: string[];

  @ApiProperty({ type: [String] })
  industriesServed: string[];

  @ApiProperty({ nullable: true, type: Object })
  teachingExperience: ITeachingExperience | null;

  @ApiProperty({ nullable: true, type: Object })
  consultingExperience: IConsultingExperience | null;

  @ApiProperty({ nullable: true, type: Object })
  availability: IAvailabilitySchedule | null;

  @ApiProperty({ nullable: true, type: Object })
  pricing: IPricing | null;

  @ApiProperty({ enum: TutorKycStatus })
  kycStatus: TutorKycStatus;

  @ApiProperty({ type: [TutorEducation] })
  education: TutorEducation[];

  @ApiProperty({ type: [TutorCertification] })
  certifications: TutorCertification[];

  @ApiProperty({ type: [TutorWorkExperience] })
  workExperience: TutorWorkExperience[];

  @ApiProperty({ type: [TutorPortfolioItem] })
  portfolioItems: TutorPortfolioItem[];

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

function toPublicUser(profile: TutorProfile): TutorProfilePublicUserDto {
  return {
    id: profile.user.id,
    displayName: profile.user.displayName,
    photoUrl: profile.user.photoUrl ?? null,
    bio: profile.user.bio ?? null,
    country: profile.user.country ?? null,
    timezone: profile.user.timezone ?? null,
    headline: profile.user.headline ?? null,
  };
}

function withoutProfile<T extends { tutorProfile?: unknown }>(item: T): T {
  const rest = { ...item };
  delete rest.tutorProfile;
  return rest;
}

export function toTutorProfilePublicResponse(
  profile: TutorProfile,
): TutorProfilePublicResponseDto {
  const dto = new TutorProfilePublicResponseDto();
  dto.id = profile.id;
  dto.userId = profile.userId;
  dto.user = toPublicUser(profile);
  dto.headline = profile.headline ?? null;
  dto.yearsExperience = profile.yearsExperience;
  dto.expertiseAreas = profile.expertiseAreas ?? [];
  dto.industriesServed = profile.industriesServed ?? [];
  dto.teachingExperience = profile.teachingExperience ?? null;
  dto.consultingExperience = profile.consultingExperience ?? null;
  dto.availability = profile.availability ?? null;
  dto.pricing = profile.pricing ?? null;
  dto.kycStatus = profile.kycStatus;
  dto.education = (profile.education ?? []).map((item) => withoutProfile(item));
  dto.certifications = (profile.certifications ?? []).map((item) =>
    withoutProfile(item),
  );
  dto.workExperience = (profile.workExperience ?? []).map((item) =>
    withoutProfile(item),
  );
  dto.portfolioItems = (profile.portfolioItems ?? []).map((item) =>
    withoutProfile(item),
  );
  dto.createdAt = profile.createdAt;
  dto.updatedAt = profile.updatedAt;
  return dto;
}
