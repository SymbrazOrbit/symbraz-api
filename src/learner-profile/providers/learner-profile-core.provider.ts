import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LearnerProfile } from '../entities/learner-profile.entity';
import { UpdateLearnerProfileDto } from '../dtos/update-learner-profile.dto';

@Injectable()
export class LearnerProfileCoreProvider {
  constructor(
    @InjectRepository(LearnerProfile)
    private readonly profileRepository: Repository<LearnerProfile>,
  ) {}

  async getOrCreateForUser(userId: string): Promise<LearnerProfile> {
    const existing = await this.profileRepository.findOne({
      where: { userId },
    });

    if (existing) {
      return existing;
    }

    const created = this.profileRepository.create({ userId });

    return this.profileRepository.save(created);
  }

  async update(
    userId: string,
    dto: UpdateLearnerProfileDto,
  ): Promise<LearnerProfile> {
    const profile = await this.getOrCreateForUser(userId);

    Object.assign(profile, dto);

    return this.profileRepository.save(profile);
  }

  async addSavedTutor(
    userId: string,
    tutorUserId: string,
  ): Promise<LearnerProfile> {
    const profile = await this.getOrCreateForUser(userId);

    if (!profile.savedTutorIds.includes(tutorUserId)) {
      profile.savedTutorIds = [...profile.savedTutorIds, tutorUserId];
      await this.profileRepository.save(profile);
    }

    return profile;
  }

  async removeSavedTutor(
    userId: string,
    tutorUserId: string,
  ): Promise<LearnerProfile> {
    const profile = await this.getOrCreateForUser(userId);

    profile.savedTutorIds = profile.savedTutorIds.filter(
      (id) => id !== tutorUserId,
    );

    return this.profileRepository.save(profile);
  }

  async findByUserId(userId: string): Promise<LearnerProfile> {
    const profile = await this.profileRepository.findOne({ where: { userId } });

    if (!profile) {
      throw new NotFoundException('Learner profile not found');
    }

    return profile;
  }
}
