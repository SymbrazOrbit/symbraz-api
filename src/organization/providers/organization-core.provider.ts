import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Organization } from '../entities/organization.entity';
import { CreateOrganizationDto } from '../dtos/create-organization.dto';
import { UpdateOrganizationDto } from '../dtos/update-organization.dto';
import { OrganizationVerificationStatus } from '../enums/organization-verification-status.enum';

@Injectable()
export class OrganizationCoreProvider {
  constructor(
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
  ) {}

  async create(
    dto: CreateOrganizationDto,
    ownerId: string,
  ): Promise<Organization> {
    const slug = await this.generateUniqueSlug(dto.name);

    const organization = this.organizationRepository.create({
      ...dto,
      slug,
      ownerId,
    });

    return this.organizationRepository.save(organization);
  }

  async findById(id: string): Promise<Organization> {
    const organization = await this.organizationRepository.findOne({
      where: { id },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    return organization;
  }

  async findBySlug(slug: string): Promise<Organization> {
    const organization = await this.organizationRepository.findOne({
      where: { slug },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    return organization;
  }

  async update(id: string, dto: UpdateOrganizationDto): Promise<Organization> {
    const organization = await this.findById(id);

    Object.assign(organization, dto);

    return this.organizationRepository.save(organization);
  }

  async markVerificationStatus(
    id: string,
    status: OrganizationVerificationStatus,
  ): Promise<Organization> {
    const organization = await this.findById(id);

    organization.verificationStatus = status;

    return this.organizationRepository.save(organization);
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    let slug = base;
    let suffix = 1;

    while (await this.organizationRepository.findOne({ where: { slug } })) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }

    return slug;
  }
}
