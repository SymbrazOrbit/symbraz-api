import { ApiProperty } from '@nestjs/swagger';
import { TutorProfile } from '../entities/tutor-profile.entity';

export class TutorProfileCreationResponseDto {
  @ApiProperty({ type: TutorProfile })
  profile: TutorProfile;

  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;
}