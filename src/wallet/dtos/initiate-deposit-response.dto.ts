import { ApiProperty } from '@nestjs/swagger';
import { WalletTransaction } from '../entities/wallet-transaction.entity';

export class InitiateDepositResponseDto {
  @ApiProperty({ type: WalletTransaction })
  transaction: WalletTransaction;

  @ApiProperty({
    example: 'https://checkout.paystack.com/xxxx',
    description: 'Redirect the user to this Paystack checkout URL',
  })
  authorizationUrl: string;

  @ApiProperty({ example: 'xxxx' })
  accessCode: string;

  @ApiProperty({ example: 'paystack_123e4567-e89b-12d3-a456-426614174000' })
  reference: string;
}
