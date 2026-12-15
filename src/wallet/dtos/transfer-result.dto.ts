import { ApiProperty } from '@nestjs/swagger';
import { WalletTransaction } from '../entities/wallet-transaction.entity';

export class TransferResultDto {
  @ApiProperty({ type: WalletTransaction })
  outgoing: WalletTransaction;

  @ApiProperty({ type: WalletTransaction })
  incoming: WalletTransaction;
}
