import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorCertification } from '../entities/tutor-certification.entity';
import { CreateCertificationDto } from '../dtos/create-certification.dto';

@Injectable()
export class TutorCertificationProvider {
  constructor(
    @InjectRepository(TutorCertification)
    private readonly certificationRepository: Repository<TutorCertification>,
  ) {}

  async create(
    tutorProfileId: string,
    dto: CreateCertificationDto,
  ): Promise<TutorCertification> {
    const entry = this.certificationRepository.create({
      tutorProfileId,
      ...dto,
    });

    return this.certificationRepository.save(entry);
  }

  async listByProfile(tutorProfileId: string): Promise<TutorCertification[]> {
    return this.certificationRepository.find({ where: { tutorProfileId } });
  }

  async remove(id: string): Promise<void> {
    const entry = await this.certificationRepository.findOne({ where: { id } });

    if (!entry) {
      throw new NotFoundException('Certification entry not found');
    }

    await this.certificationRepository.remove(entry);
  }
}
