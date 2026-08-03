import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorPortfolioItem } from '../entities/tutor-portfolio-item.entity';
import { TutorProfile } from '../entities/tutor-profile.entity';
import { CreatePortfolioItemDto } from '../dtos/create-portfolio-item.dto';

@Injectable()
export class TutorPortfolioProvider {
  constructor(
    @InjectRepository(TutorPortfolioItem)
    private readonly portfolioRepository: Repository<TutorPortfolioItem>,
    @InjectRepository(TutorProfile)
    private readonly profileRepository: Repository<TutorProfile>,
  ) {}

  async create(
    tutorProfileId: string,
    dto: CreatePortfolioItemDto,
  ): Promise<TutorPortfolioItem> {
    const entry = this.portfolioRepository.create({ tutorProfileId, ...dto });

    return this.portfolioRepository.save(entry);
  }

  async listByProfile(tutorProfileId: string): Promise<TutorPortfolioItem[]> {
    return this.portfolioRepository.find({ where: { tutorProfileId } });
  }

  async remove(id: string, callerUserId: string): Promise<void> {
    const entry = await this.portfolioRepository.findOne({ where: { id } });

    if (!entry) {
      throw new NotFoundException('Portfolio item not found');
    }

    await this.assertOwnership(entry.tutorProfileId, callerUserId);

    await this.portfolioRepository.remove(entry);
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
