import { Module } from '@nestjs/common';
import { OrganizationService } from './organization.service';
import { OrganizationMemberProvider } from './providers/organization-member.provider';
import { OrganizationController } from './organization.controller';
import { OrganizationVerificationProvider } from './providers/organization-verification.provider';
import { OrganizationCoreProvider } from './providers/organization-core.provider';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationMember } from './entities/organization-member.entity';
import { OrganizationVerification } from './entities/organization-verification.entity';
import { Organization } from './entities/organization.entity';
import { OrganizationRoleGuard } from './guards/organization-role.guard';
import { AdminModule } from 'src/admin/admin.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      OrganizationMember,
      OrganizationVerification,
      Organization,
    ]),
    AdminModule,
  ],
  providers: [
    OrganizationService,
    OrganizationMemberProvider,
    OrganizationCoreProvider,
    OrganizationVerificationProvider,
    OrganizationRoleGuard,
  ],
  controllers: [OrganizationController],
  exports: [OrganizationService],
})
export class OrganizationModule {}
