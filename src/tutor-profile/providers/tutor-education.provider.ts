import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorEducation } from '../entities/tutor-education.entity';
import { TutorProfile } from '../entities/tutor-profile.entity';
import { CreateEducationDto } from '../dtos/create-education.dto';

@Injectable()
export class TutorEducationProvider {
  constructor(
    @InjectRepository(TutorEducation)
    private readonly educationRepository: Repository<TutorEducation>,
    @InjectRepository(TutorProfile)
    private readonly profileRepository: Repository<TutorProfile>,
  ) {}

  async create(
    tutorProfileId: string,
    dto: CreateEducationDto,
  ): Promise<TutorEducation> {
    const entry = this.educationRepository.create({ tutorProfileId, ...dto });

    return this.educationRepository.save(entry);
  }

  async listByProfile(tutorProfileId: string): Promise<TutorEducation[]> {
    return this.educationRepository.find({ where: { tutorProfileId } });
  }

  async remove(id: string, callerUserId: string): Promise<void> {
    const entry = await this.educationRepository.findOne({ where: { id } });

    if (!entry) {
      throw new NotFoundException('Education entry not found');
    }

    await this.assertOwnership(entry.tutorProfileId, callerUserId);

    await this.educationRepository.remove(entry);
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
