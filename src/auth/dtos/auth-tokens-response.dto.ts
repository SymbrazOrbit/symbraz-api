import { ApiProperty } from '@nestjs/swagger';

export class AuthTokensResponseDto {
  @ApiProperty({
    description: 'Short-lived JWT, send as `Authorization: Bearer <token>`',
  })
  accessToken: string;

  @ApiProperty({
    description:
      'Opaque token, single-use. Exchange at /auth/refresh for a new pair.',
  })
  refreshToken: string;
}
