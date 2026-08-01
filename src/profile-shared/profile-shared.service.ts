import { Injectable } from '@nestjs/common';
import { VerificationBadgeProvider } from './providers/verification-badge.provider';
import { ProfileVisibilityProvider } from './providers/profile-visibility.provider';
import { VerificationBadge } from './entities/verification-badge.entity';
import { ProfileVisibilitySetting } from './entities/profile-visibility-setting.entity';
import { VerificationBadgeType } from '../common/enums/verification-badge-type.enum';
import { UpdateVisibilitySettingsDto } from './dtos/update-visibility-settings.dto';

@Injectable()
export class ProfileSharedService {
  constructor(
    private readonly badgeProvider: VerificationBadgeProvider,
    private readonly visibilityProvider: ProfileVisibilityProvider,
  ) {}

  async awardBadge(
    userId: string,
    badgeType: VerificationBadgeType,
  ): Promise<VerificationBadge> {
    return this.badgeProvider.award(userId, badgeType);
  }

  async revokeBadge(
    userId: string,
    badgeType: VerificationBadgeType,
  ): Promise<VerificationBadge> {
    return this.badgeProvider.revoke(userId, badgeType);
  }

  async listBadges(userId: string): Promise<VerificationBadge[]> {
    return this.badgeProvider.listActiveForUser(userId);
  }

  async getVisibilitySettings(
    userId: string,
  ): Promise<ProfileVisibilitySetting> {
    return this.visibilityProvider.getOrCreateForUser(userId);
  }

  async updateVisibilitySettings(
    userId: string,
    dto: UpdateVisibilitySettingsDto,
  ): Promise<ProfileVisibilitySetting> {
    return this.visibilityProvider.update(userId, dto);
  }
}
