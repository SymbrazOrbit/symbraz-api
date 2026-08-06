import { ApiProperty } from '@nestjs/swagger';
import { EmployerProfile } from '../entities/employer-profile.entity';

export class EmployerProfileCreationResponseDto {
  @ApiProperty({ type: EmployerProfile })
  profile: EmployerProfile;

  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;
}