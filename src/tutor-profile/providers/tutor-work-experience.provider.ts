import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorWorkExperience } from '../entities/tutor-work-experience.entity';
import { CreateWorkExperienceDto } from '../dtos/create-work-experience.dto';

@Injectable()
export class TutorWorkExperienceProvider {
  constructor(
    @InjectRepository(TutorWorkExperience)
    private readonly workExperienceRepository: Repository<TutorWorkExperience>,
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

  async remove(id: string): Promise<void> {
    const entry = await this.workExperienceRepository.findOne({
      where: { id },
    });

    if (!entry) {
      throw new NotFoundException('Work experience entry not found');
    }

    await this.workExperienceRepository.remove(entry);
  }
}
