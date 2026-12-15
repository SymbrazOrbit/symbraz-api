import { ApiProperty } from '@nestjs/swagger';
import { EmployerProfileResponseDto } from './employer-profile-response.dto';

export class EmployerProfileCreationResponseDto {
  @ApiProperty({ type: EmployerProfileResponseDto })
  profile: EmployerProfileResponseDto;

  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;
}
