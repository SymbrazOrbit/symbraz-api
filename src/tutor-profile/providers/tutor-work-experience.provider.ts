import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorWorkExperience } from '../entities/tutor-work-experience.entity';
import { TutorProfile } from '../entities/tutor-profile.entity';
import { CreateWorkExperienceDto } from '../dtos/create-work-experience.dto';

@Injectable()
export class TutorWorkExperienceProvider {
  constructor(
    @InjectRepository(TutorWorkExperience)
    private readonly workExperienceRepository: Repository<TutorWorkExperience>,
    @InjectRepository(TutorProfile)
    private readonly profileRepository: Repository<TutorProfile>,
  ) {}

  async create(
    tutorProfileId: string,
    dto: CreateWorkExperienceDto,
  ): Promise<TutorWorkExperience> {
    const entry = this.workExperienceRepository.create({
      tutorProfileId,
      ...dto,
    });

    return this.workExperienceRepository.save(entry);
  }

  async listByProfile(tutorProfileId: string): Promise<TutorWorkExperience[]> {
    return this.workExperienceRepository.find({ where: { tutorProfileId } });
  }

  async remove(id: string, callerUserId: string): Promise<void> {
    const entry = await this.workExperienceRepository.findOne({
      where: { id },
    });

    if (!entry) {
      throw new NotFoundException('Work experience entry not found');
    }

    await this.assertOwnership(entry.tutorProfileId, callerUserId);

    await this.workExperienceRepository.remove(entry);
  }

  private async assertOwnership(
    tutorProfileId: string,
    callerUserId: string,
  ): Promise<void> {
    const profile = await this.profileRepository.findOne({
      where: { id: tutorProfileId },
    });

    if (!profile) {
      throw new NotFoundException('Tutor profile not found');
    }

    if (profile.userId !== callerUserId) {
      throw new ForbiddenException('You do not own this tutor profile');
    }
  }
}
