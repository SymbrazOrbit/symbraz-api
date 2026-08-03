import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Wallet } from './entities/wallet.entity';
import { WalletBalance } from './entities/wallet-balance.entity';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { EscrowHold } from './entities/escrow-hold.entity';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { WalletCoreProvider } from './providers/wallet-core.provider';
import { WalletLedgerProvider } from './providers/wallet-ledger.provider';
import { EscrowProvider } from './providers/escrow.provider';
import { GatewayRoutingProvider } from './providers/gateway-routing.provider';
import { UserModule } from '../user/user.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Wallet,
      WalletBalance,
      WalletTransaction,
      EscrowHold,
    ]),
    UserModule,
    forwardRef(() => AdminModule),
  ],
  controllers: [WalletController],
  providers: [
    WalletService,
    WalletCoreProvider,
    WalletLedgerProvider,
    EscrowProvider,
    GatewayRoutingProvider,
  ],
  exports: [WalletService],
})
export class WalletModule {}
