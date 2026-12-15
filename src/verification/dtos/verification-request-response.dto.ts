import { ApiProperty } from '@nestjs/swagger';

export type VerificationChannel = 'email' | 'phone';

export class VerificationRequestResponseDto {
  @ApiProperty({ example: true })
  sent: boolean;

  @ApiProperty({ enum: ['email', 'phone'], example: 'email' })
  channel: VerificationChannel;

  @ApiProperty({
    required: false,
    description:
      'Only included outside production when EXPOSE_VERIFICATION_CODE is enabled',
  })
  code?: string;
}
