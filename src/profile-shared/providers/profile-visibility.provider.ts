import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProfileVisibilitySetting } from '../entities/profile-visibility-setting.entity';
import { UpdateVisibilitySettingsDto } from '../dtos/update-visibility-settings.dto';

@Injectable()
export class ProfileVisibilityProvider {
  constructor(
    @InjectRepository(ProfileVisibilitySetting)
    private readonly settingRepository: Repository<ProfileVisibilitySetting>,
  ) {}

  async getOrCreateForUser(userId: string): Promise<ProfileVisibilitySetting> {
    const existing = await this.settingRepository.findOne({
      where: { userId },
    });

    if (existing) {
      return existing;
    }

    const created = this.settingRepository.create({ userId });

    return this.settingRepository.save(created);
  }

  async update(
    userId: string,
    dto: UpdateVisibilitySettingsDto,
  ): Promise<ProfileVisibilitySetting> {
    const setting = await this.getOrCreateForUser(userId);

    Object.assign(setting, dto);

    return this.settingRepository.save(setting);
  }
}
