import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VerificationBadge } from '../entities/verification-badge.entity';
import { VerificationBadgeType } from '../../common/enums/verification-badge-type.enum';

@Injectable()
export class VerificationBadgeProvider {
  constructor(
    @InjectRepository(VerificationBadge)
    private readonly badgeRepository: Repository<VerificationBadge>,
  ) {}

  async award(
    userId: string,
    badgeType: VerificationBadgeType,
  ): Promise<VerificationBadge> {
    const existing = await this.badgeRepository.findOne({
      where: { userId, badgeType },
    });

    if (existing && !existing.revokedAt) {
      throw new ConflictException('User already holds this badge');
    }

    if (existing) {
      existing.revokedAt = null;
      existing.awardedAt = new Date();
      return this.badgeRepository.save(existing);
    }

    const badge = this.badgeRepository.create({
      userId,
      badgeType,
      awardedAt: new Date(),
    });

    return this.badgeRepository.save(badge);
  }

  async revoke(
    userId: string,
    badgeType: VerificationBadgeType,
  ): Promise<VerificationBadge> {
    const badge = await this.badgeRepository.findOne({
      where: { userId, badgeType },
    });

    if (!badge || badge.revokedAt) {
      throw new ConflictException('User does not hold this badge');
    }

    badge.revokedAt = new Date();

    return this.badgeRepository.save(badge);
  }

  async listActiveForUser(userId: string): Promise<VerificationBadge[]> {
    return this.badgeRepository
      .createQueryBuilder('badge')
      .where('badge.user_id = :userId', { userId })
      .andWhere('badge.revoked_at IS NULL')
      .getMany();
  }
}
