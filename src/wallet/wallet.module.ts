import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Wallet } from './entities/wallet.entity';
import { WalletBalance } from './entities/wallet-balance.entity';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { EscrowHold } from './entities/escrow-hold.entity';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { PaymentWebhookController } from './payment-webhook.controller';
import { WalletCoreProvider } from './providers/wallet-core.provider';
import { WalletLedgerProvider } from './providers/wallet-ledger.provider';
import { EscrowProvider } from './providers/escrow.provider';
import { GatewayRoutingProvider } from './providers/gateway-routing.provider';
import { GatewayWebhookProvider } from './providers/gateway-webhook.provider';
import { PaystackClientProvider } from './providers/paystack-client.provider';
import { UserModule } from '../user/user.module';
import { TutorProfileModule } from '../tutor-profile/tutor-profile.module';
import { AdminModule } from '../admin/admin.module';
import { RequireVerifiedGuard } from '../auth/guards/require-verified.guard';
import { ManualPaymentConfirmationGuard } from './guards/manual-payment-confirmation.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Wallet,
      WalletBalance,
      WalletTransaction,
      EscrowHold,
    ]),
    UserModule,
    TutorProfileModule,
    // Imported so the manual FINANCE_ADMIN confirm endpoints can use
    // PlatformRoleGuard. forwardRef keeps the AdminModule <-> WalletModule
    // cycle (AdminService consumes WalletService) resolvable.
    forwardRef(() => AdminModule),
  ],
  controllers: [WalletController, PaymentWebhookController],
  providers: [
    WalletService,
    WalletCoreProvider,
    WalletLedgerProvider,
    EscrowProvider,
    GatewayRoutingProvider,
    GatewayWebhookProvider,
    PaystackClientProvider,
    RequireVerifiedGuard,
    ManualPaymentConfirmationGuard,
  ],
  exports: [WalletService],
})
export class WalletModule {}
