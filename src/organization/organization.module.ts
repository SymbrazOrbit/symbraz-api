import { Module } from '@nestjs/common';
import { OrganizationService } from './organization.service';
import { OrganizationMemberProvider } from './providers/organization-member.provider';
import { OrganizationController } from './organization.controller';
import { OrganizationVerificationProvider } from './providers/organization-verification.provider';
import { OrganizationCoreProvider } from './providers/organization-core.provider';

@Module({
  providers: [OrganizationService, OrganizationMemberProvider, OrganizationCoreProvider, OrganizationVerificationProvider],
  controllers: [OrganizationController],
  exports: [OrganizationService]
})
export class OrganizationModule {}
