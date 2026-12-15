import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminAssignment } from './entities/admin-assignment.entity';
import { AuditLog } from './entities/audit-log.entity';
import { Dispute } from './entities/dispute.entity';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminAssignmentProvider } from './providers/admin-assignment.provider';
import { AuditLogProvider } from './providers/audit-log.provider';
import { DisputeProvider } from './providers/dispute.provider';
import { DisputeOrchestratorProvider } from './providers/dispute-orchestrator.provider';
import { PlatformRoleGuard } from './guards/platform-role.guard';
import { UserModule } from '../user/user.module';
import { WalletModule } from '../wallet/wallet.module';
import { LearningMarketplaceModule } from '../learning-marketplace/learning-marketplace.module';
import { TalentMarketplaceModule } from '../talent-marketplace/talent-marketplace.module';
import { TutorProfileModule } from 'src/tutor-profile/tutor-profile.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AdminAssignment, AuditLog, Dispute]),
    UserModule,
    forwardRef(() => LearningMarketplaceModule),
    TalentMarketplaceModule,
    forwardRef(() => TutorProfileModule),
    forwardRef(() => WalletModule),
  ],
  controllers: [AdminController],
  providers: [
    AdminService,
    AdminAssignmentProvider,
    AuditLogProvider,
    DisputeProvider,
    DisputeOrchestratorProvider,
    PlatformRoleGuard,
  ],
  exports: [
    PlatformRoleGuard,
    AdminAssignmentProvider,
    AuditLogProvider,
    DisputeOrchestratorProvider,
  ],
})
export class AdminModule {}
