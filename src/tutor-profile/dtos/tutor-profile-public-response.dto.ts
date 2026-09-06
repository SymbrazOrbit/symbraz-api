import { ApiProperty } from '@nestjs/swagger';
import { TutorProfile } from '../entities/tutor-profile.entity';

export class TutorProfilePublicUserDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ nullable: true })
  photoUrl: string | null;

  @ApiProperty({ nullable: true })
  bio: string | null;

  @ApiProperty({ nullable: true })
  country: string | null;

  @ApiProperty({ nullable: true })
  timezone: string | null;

  @ApiProperty({ nullable: true })
  headline: string | null;
}

/**
 * Everything on TutorProfile itself (teaching/consulting experience,
 * availability, pricing, education, certifications, portfolio, etc.) is
 * meant to be publicly visible on a tutor's profile page. The one thing that
 * is NOT safe to expose is the nested `user` relation as-is: User carries
 * passwordHash, email, phone, status, roles and 2FA flags, none of which
 * belong on a public endpoint. This type/factory swaps that relation for a
 * display-only summary, following the same fromEntity() pattern already
 * used by UserResponseDto in the user module.
 */
export type TutorProfilePublicResponseDto = Omit<TutorProfile, 'user'> & {
  user: TutorProfilePublicUserDto;
};

export function toTutorProfilePublicResponse(
  profile: TutorProfile,
): TutorProfilePublicResponseDto {
  const { user, ...rest } = profile;

  return {
    ...rest,
    user: {
      id: user.id,
      displayName: user.displayName,
      photoUrl: user.photoUrl ?? null,
      bio: user.bio ?? null,
      country: user.country ?? null,
      timezone: user.timezone ?? null,
      headline: user.headline ?? null,
    },
  };
}