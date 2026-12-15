import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmployerProfile } from '../entities/employer-profile.entity';
import { UpdateEmployerProfileDto } from '../dtos/update-employer-profile.dto';
import { AccountType } from '../../common/enums/account-type.enum';
import { OrganizationService } from '../../organization/organization.service';
import { OrganizationMemberStatus } from '../../organization/enums/organization-member-status.enum';

@Injectable()
export class EmployerProfileCoreProvider {
  constructor(
    @InjectRepository(EmployerProfile)
    private readonly profileRepository: Repository<EmployerProfile>,
    private readonly organizationService: OrganizationService,
  ) {}

  async getOrCreateForUser(userId: string): Promise<EmployerProfile> {
    const existing = await this.profileRepository.findOne({
      where: { userId },
      relations: ['organization'],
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

    if (dto.organizationId) {
      await this.assertActiveMembership(dto.organizationId, userId);
    }

    Object.assign(profile, dto);

    return this.profileRepository.save(profile);
  }

  private async assertActiveMembership(
    organizationId: string,
    userId: string,
  ): Promise<void> {
    const membership = await this.organizationService.findMembership(
      organizationId,
      userId,
    );

    if (!membership || membership.status !== OrganizationMemberStatus.ACTIVE) {
      throw new ForbiddenException(
        'You are not an active member of this organization',
      );
    }
  }

  async findByUserId(userId: string): Promise<EmployerProfile> {
    const profile = await this.profileRepository.findOne({
      where: { userId },
      relations: ['organization'],
    });

    if (!profile) {
      throw new NotFoundException('Employer profile not found');
    }

    return profile;
  }
}
