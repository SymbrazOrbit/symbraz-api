import { ApiProperty } from '@nestjs/swagger';
import { LearnerProfile } from '../entities/learner-profile.entity';

export class LearnerProfileCreationResponseDto {
  @ApiProperty({ type: LearnerProfile })
  profile: LearnerProfile;

  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;
}