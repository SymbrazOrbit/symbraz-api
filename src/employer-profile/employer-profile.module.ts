import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployerProfile } from './entities/employer-profile.entity';
import { EmployerProfileService } from './employer-profile.service';
import { EmployerProfileController } from './employer-profile.controller';
import { EmployerProfileCoreProvider } from './providers/employer-profile-core.provider';
import { UserModule } from '../user/user.module';
import { OrganizationModule } from '../organization/organization.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([EmployerProfile]),
    UserModule,
    OrganizationModule,
  ],
  controllers: [EmployerProfileController],
  providers: [EmployerProfileService, EmployerProfileCoreProvider],
  exports: [EmployerProfileService],
})
export class EmployerProfileModule {}
