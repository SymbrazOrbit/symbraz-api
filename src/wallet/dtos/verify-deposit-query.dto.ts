import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class VerifyDepositQueryDto {
  @ApiProperty({
    example: 'paystack_123e4567-e89b-12d3-a456-426614174000',
    description:
      'Gateway reference returned by POST /wallet/me/deposits/initiate',
  })
  @Matches(/^paystack_[0-9a-f-]{36}$/, {
    message: 'reference must be a Paystack gateway reference',
  })
  reference: string;
}
