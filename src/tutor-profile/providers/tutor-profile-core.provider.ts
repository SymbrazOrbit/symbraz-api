import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorProfile } from '../entities/tutor-profile.entity';
import { TutorKycStatus } from '../enums/tutor-kyc-status.enum';
import { UpdateTutorProfileDto } from '../dtos/update-tutor-profile.dto';

@Injectable()
export class TutorProfileCoreProvider {
  constructor(
    @InjectRepository(TutorProfile)
    private readonly profileRepository: Repository<TutorProfile>,
  ) {}

  async getOrCreateForUser(userId: string): Promise<TutorProfile> {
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
    dto: UpdateTutorProfileDto,
  ): Promise<TutorProfile> {
    const profile = await this.getOrCreateForUser(userId);

    Object.assign(profile, dto);

    return this.profileRepository.save(profile);
  }

  async findByUserId(userId: string): Promise<TutorProfile> {
    const profile = await this.profileRepository.findOne({ where: { userId } });

    if (!profile) {
      throw new NotFoundException('Tutor profile not found');
    }

    return profile;
  }

  async findByUserIdOrNull(userId: string): Promise<TutorProfile | null> {
    return this.profileRepository.findOne({ where: { userId } });
  }

  async findById(id: string): Promise<TutorProfile> {
    const profile = await this.profileRepository.findOne({ where: { id } });

    if (!profile) {
      throw new NotFoundException('Tutor profile not found');
    }

    return profile;
  }

  async markKycStatus(
    id: string,
    status: TutorKycStatus,
  ): Promise<TutorProfile> {
    const profile = await this.findById(id);

    profile.kycStatus = status;

    return this.profileRepository.save(profile);
  }

  async findByIdWithRelations(id: string): Promise<TutorProfile> {
    const profile = await this.profileRepository.findOne({
      where: { id },
      relations: [
        'user',
        'education',
        'certifications',
        'workExperience',
        'portfolioItems',
      ],
    });

    if (!profile) {
      throw new NotFoundException('Tutor profile not found');
    }

    return profile;
  }
}