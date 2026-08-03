import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorCertification } from '../entities/tutor-certification.entity';
import { TutorProfile } from '../entities/tutor-profile.entity';
import { CreateCertificationDto } from '../dtos/create-certification.dto';

@Injectable()
export class TutorCertificationProvider {
  constructor(
    @InjectRepository(TutorCertification)
    private readonly certificationRepository: Repository<TutorCertification>,
    @InjectRepository(TutorProfile)
    private readonly profileRepository: Repository<TutorProfile>,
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

  async remove(id: string, callerUserId: string): Promise<void> {
    const entry = await this.certificationRepository.findOne({ where: { id } });

    if (!entry) {
      throw new NotFoundException('Certification entry not found');
    }

    await this.assertOwnership(entry.tutorProfileId, callerUserId);

    await this.certificationRepository.remove(entry);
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
