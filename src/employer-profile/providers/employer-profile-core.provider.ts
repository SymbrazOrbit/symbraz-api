import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmployerProfile } from '../entities/employer-profile.entity';
import { UpdateEmployerProfileDto } from '../dtos/update-employer-profile.dto';
import { AccountType } from '../../common/enums/account-type.enum';

@Injectable()
export class EmployerProfileCoreProvider {
  constructor(
    @InjectRepository(EmployerProfile)
    private readonly profileRepository: Repository<EmployerProfile>,
  ) {}

  async getOrCreateForUser(userId: string): Promise<EmployerProfile> {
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
    dto: UpdateEmployerProfileDto,
  ): Promise<EmployerProfile> {
    const profile = await this.getOrCreateForUser(userId);

    if (
      dto.accountType === AccountType.ORGANIZATION &&
      !dto.organizationId &&
      !profile.organizationId
    ) {
      throw new BadRequestException(
        'organizationId is required for an organization account type',
      );
    }

    Object.assign(profile, dto);

    return this.profileRepository.save(profile);
  }

  async findByUserId(userId: string): Promise<EmployerProfile> {
    const profile = await this.profileRepository.findOne({ where: { userId } });

    if (!profile) {
      throw new NotFoundException('Employer profile not found');
    }

    return profile;
  }
}
