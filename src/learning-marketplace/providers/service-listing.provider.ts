import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ServiceListing } from '../entities/service-listing.entity';
import { ServiceStatus } from '../enums/service-status.enum';
import { TutorKycStatus } from '../../tutor-profile/enums/tutor-kyc-status.enum';
import { CreateServiceListingDto } from '../dtos/create-service-listing.dto';
import { UpdateServiceListingDto } from '../dtos/update-service-listing.dto';

@Injectable()
export class ServiceListingProvider {
  constructor(
    @InjectRepository(ServiceListing)
    private readonly listingRepository: Repository<ServiceListing>,
  ) {}

  async create(
    tutorProfileId: string,
    tutorUserId: string,
    dto: CreateServiceListingDto,
  ): Promise<ServiceListing> {
    const listing = this.listingRepository.create({
      ...dto,
      tutorProfileId,
      tutorUserId,
      status: ServiceStatus.DRAFT,
    });

    return this.listingRepository.save(listing);
  }

  async findById(id: string): Promise<ServiceListing> {
    const listing = await this.listingRepository.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException('Service listing not found');
    }

    return listing;
  }

  async findPublishedById(id: string): Promise<ServiceListing> {
    const listing = await this.findById(id);

    if (listing.status !== ServiceStatus.PUBLISHED) {
      throw new NotFoundException('Service listing is not published');
    }

    return listing;
  }

  async update(
    id: string,
    tutorUserId: string,
    dto: UpdateServiceListingDto,
  ): Promise<ServiceListing> {
    const listing = await this.findById(id);
    this.assertOwnership(listing, tutorUserId);

    Object.assign(listing, dto);

    return this.listingRepository.save(listing);
  }

  async setStatus(
    id: string,
    tutorUserId: string,
    status: ServiceStatus,
  ): Promise<ServiceListing> {
    const listing = await this.findById(id);
    this.assertOwnership(listing, tutorUserId);

    listing.status = status;

    return this.listingRepository.save(listing);
  }

  async listByTutor(tutorUserId: string): Promise<ServiceListing[]> {
    return this.listingRepository.find({ where: { tutorUserId } });
  }

  async listPublished(filters: {
    category?: string;
    deliveryMode?: string;
  }): Promise<ServiceListing[]> {
    const query = this.listingRepository
      .createQueryBuilder('listing')
      .innerJoin('listing.tutorProfile', 'tutorProfile')
      .where('listing.status = :status', { status: ServiceStatus.PUBLISHED })
      .andWhere('tutorProfile.kycStatus = :kycStatus', {
        kycStatus: TutorKycStatus.VERIFIED,
      });

    if (filters.category) {
      query.andWhere('listing.category = :category', {
        category: filters.category,
      });
    }

    if (filters.deliveryMode) {
      query.andWhere('listing.delivery_mode = :deliveryMode', {
        deliveryMode: filters.deliveryMode,
      });
    }

    return query.getMany();
  }

  private assertOwnership(listing: ServiceListing, tutorUserId: string): void {
    if (listing.tutorUserId !== tutorUserId) {
      throw new ForbiddenException('You do not own this service listing');
    }
  }
}
