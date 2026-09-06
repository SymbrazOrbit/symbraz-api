import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ServiceListing } from '../entities/service-listing.entity';
import { ServiceStatus } from '../enums/service-status.enum';
import { TutorKycStatus } from '../../tutor-profile/enums/tutor-kyc-status.enum';
import { SearchServiceListingsQueryDto } from '../dtos/search-service-listings-query.dto';
import { ServiceListingSearchResponseDto } from '../dtos/service-listing-search-result.dto';

@Injectable()
export class ServiceListingSearchProvider {
  constructor(
    @InjectRepository(ServiceListing)
    private readonly listingRepository: Repository<ServiceListing>,
  ) {}

  async search(
    filters: SearchServiceListingsQueryDto,
  ): Promise<ServiceListingSearchResponseDto> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 12;

    const query = this.listingRepository
      .createQueryBuilder('listing')
      .innerJoinAndSelect('listing.tutorProfile', 'tutorProfile')
      .innerJoinAndSelect('listing.tutorUser', 'tutorUser')
      .where('listing.status = :status', { status: ServiceStatus.PUBLISHED })
      .andWhere('tutorProfile.kyc_status = :kycStatus', {
        kycStatus: TutorKycStatus.VERIFIED,
      });

    if (filters.query) {
      query.andWhere(
        '(listing.title ILIKE :query OR listing.short_description ILIKE :query OR :queryTag = ANY(listing.tags))',
        { query: `%${filters.query}%`, queryTag: filters.query },
      );
    }

    if (filters.tutorProfileId) {
      query.andWhere('tutorProfile.id = :tutorProfileId', {
        tutorProfileId: filters.tutorProfileId,
      });
    }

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

    if (filters.language) {
      query.andWhere(':language = ANY(listing.languages)', {
        language: filters.language,
      });
    }

    if (filters.minPrice !== undefined) {
      query.andWhere('listing.price >= :minPrice', {
        minPrice: filters.minPrice,
      });
    }

    if (filters.maxPrice !== undefined) {
      query.andWhere('listing.price <= :maxPrice', {
        maxPrice: filters.maxPrice,
      });
    }

    switch (filters.sortBy) {
      case 'price-low':
        query.orderBy('listing.price', 'ASC');
        break;
      case 'price-high':
        query.orderBy('listing.price', 'DESC');
        break;
      case 'newest':
        query.orderBy('listing.created_at', 'DESC');
        break;
      case 'relevance':
      default:
        query.orderBy('listing.created_at', 'DESC');
        break;
    }

    query.skip((page - 1) * limit).take(limit);

    const [listings, total] = await query.getManyAndCount();

    return {
      items: listings.map((listing) => ({
        id: listing.id,
        title: listing.title,
        shortDescription: listing.shortDescription,
        category: listing.category,
        subcategory: listing.subcategory ?? null,
        tags: listing.tags,
        price: listing.price,
        currency: listing.currency,
        pricingModel: listing.pricingModel,
        deliveryMode: listing.deliveryMode,
        engagementType: listing.engagementType,
        languages: listing.languages,
        tutor: {
          id: listing.tutorProfile.id,
          userId: listing.tutorUser.id,
          displayName: listing.tutorUser.displayName,
          photoUrl: listing.tutorUser.photoUrl ?? null,
          headline:
            listing.tutorProfile.headline ?? listing.tutorUser.headline ?? null,
          yearsExperience: listing.tutorProfile.yearsExperience,
          country: listing.tutorUser.country ?? null,
        },
      })),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}