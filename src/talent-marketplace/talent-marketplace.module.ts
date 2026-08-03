import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Opportunity } from './entities/opportunity.entity';
import { Proposal } from './entities/proposal.entity';
import { Contract } from './entities/contract.entity';
import { Milestone } from './entities/milestone.entity';
import { TalentMarketplaceService } from './talent-marketplace.service';
import { TalentMarketplaceController } from './talent-marketplace.controller';
import { OpportunityProvider } from './providers/opportunity.provider';
import { ProposalProvider } from './providers/proposal.provider';
import { ContractProvider } from './providers/contract.provider';
import { MilestoneProvider } from './providers/milestone.provider';
import { WalletModule } from '../wallet/wallet.module';
import { CommunicationModule } from '../communication/communication.module';
import { UserModule } from '../user/user.module';
import { RequireVerifiedGuard } from '../auth/guards/require-verified.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Opportunity, Proposal, Contract, Milestone]),
    WalletModule,
    CommunicationModule,
    UserModule,
  ],
  controllers: [TalentMarketplaceController],
  providers: [
    TalentMarketplaceService,
    OpportunityProvider,
    ProposalProvider,
    ContractProvider,
    MilestoneProvider,
    RequireVerifiedGuard,
  ],
  exports: [TalentMarketplaceService],
})
export class TalentMarketplaceModule {}
