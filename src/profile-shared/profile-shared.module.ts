import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VerificationBadge } from './entities/verification-badge.entity';
import { ProfileVisibilitySetting } from './entities/profile-visibility-setting.entity';
import { ProfileSharedService } from './profile-shared.service';
import { ProfileSharedController } from './profile-shared.controller';
import { VerificationBadgeProvider } from './providers/verification-badge.provider';
import { ProfileVisibilityProvider } from './providers/profile-visibility.provider';

@Module({
  imports: [
    TypeOrmModule.forFeature([VerificationBadge, ProfileVisibilitySetting]),
  ],
  controllers: [ProfileSharedController],
  providers: [
    ProfileSharedService,
    VerificationBadgeProvider,
    ProfileVisibilityProvider,
  ],
  exports: [ProfileSharedService],
})
export class ProfileSharedModule {}
