import { ApiProperty } from '@nestjs/swagger';

export class VerificationConfirmResponseDto {
  @ApiProperty({ example: true })
  verified: boolean;
}
