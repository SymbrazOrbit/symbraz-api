import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorPortfolioItem } from '../entities/tutor-portfolio-item.entity';
import { CreatePortfolioItemDto } from '../dtos/create-portfolio-item.dto';

@Injectable()
export class TutorPortfolioProvider {
  constructor(
    @InjectRepository(TutorPortfolioItem)
    private readonly portfolioRepository: Repository<TutorPortfolioItem>,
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

  async remove(id: string): Promise<void> {
    const entry = await this.portfolioRepository.findOne({ where: { id } });

    if (!entry) {
      throw new NotFoundException('Portfolio item not found');
    }

    await this.portfolioRepository.remove(entry);
  }
}
