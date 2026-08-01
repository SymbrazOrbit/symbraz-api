import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorEducation } from '../entities/tutor-education.entity';
import { CreateEducationDto } from '../dtos/create-education.dto';

@Injectable()
export class TutorEducationProvider {
  constructor(
    @InjectRepository(TutorEducation)
    private readonly educationRepository: Repository<TutorEducation>,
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

  async remove(id: string): Promise<void> {
    const entry = await this.educationRepository.findOne({ where: { id } });

    if (!entry) {
      throw new NotFoundException('Education entry not found');
    }

    await this.educationRepository.remove(entry);
  }
}
