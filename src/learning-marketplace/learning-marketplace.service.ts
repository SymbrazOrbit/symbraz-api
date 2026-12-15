import {
  BadRequestException,
  ConflictException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { TutorProfile } from '../tutor-profile/entities/tutor-profile.entity';
import { TutorAvailabilityService } from '../tutor-availability/tutor-availability.service';
import { ServiceListingProvider } from './providers/service-listing.provider';
import { ServiceListingSearchProvider } from './providers/service-listing-search.provider';
import { BookingLifecycleProvider } from './providers/booking-lifecycle.provider';
import { AvailabilityProvider } from './providers/availability.provider';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { WalletService } from '../wallet/wallet.service';
import { CreateServiceListingDto } from './dtos/create-service-listing.dto';
import { UpdateServiceListingDto } from './dtos/update-service-listing.dto';
import { CreateBookingDto } from './dtos/create-booking.dto';
import { ServiceListing } from './entities/service-listing.entity';
import { Booking } from './entities/booking.entity';
import { ServiceStatus } from './enums/service-status.enum';
import { BookingStatus } from './enums/booking-status.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';
import { CommunicationService } from '../communication/communication.service';
import { SearchServiceListingsQueryDto } from './dtos/search-service-listings-query.dto';
import { ServiceListingSearchResponseDto } from './dtos/service-listing-search-result.dto';
import { AvailabilityResponseDto } from './dtos/availability-slot-response.dto';
import {
  toBookingDisplayResponse,
  type BookingDisplayResponseDto,
} from './dtos/booking-display-response.dto';
import { DisputeOrchestratorProvider } from '../admin/providers/dispute-orchestrator.provider';
import { Dispute } from '../admin/entities/dispute.entity';

// TODO: replace with Admin-configurable, per-category commission once the
// Admin module exists (FRD section 6: "Configurable % by administrator, can
// vary per service category").
const DEFAULT_COMMISSION_PERCENT = 10;

@Injectable()
export class LearningMarketplaceService {
  constructor(
    private readonly listingProvider: ServiceListingProvider,
    private readonly listingSearchProvider: ServiceListingSearchProvider,
    private readonly bookingProvider: BookingLifecycleProvider,
    private readonly availabilityProvider: AvailabilityProvider,
    private readonly tutorProfileService: TutorProfileService,
    private readonly walletService: WalletService,
    private readonly communicationService: CommunicationService,
    private readonly disputeOrchestratorProvider: DisputeOrchestratorProvider,
    @Optional()
    private readonly tutorAvailabilityService?: TutorAvailabilityService,
    @Optional()
    private readonly dataSource?: DataSource,
  ) {}

  async createListing(
    tutorUserId: string,
    dto: CreateServiceListingDto,
  ): Promise<ServiceListing> {
    const tutorProfile =
      await this.tutorProfileService.getByUserId(tutorUserId);
    return this.listingProvider.create(tutorProfile.id, tutorUserId, dto);
  }

  async updateListing(
    id: string,
    tutorUserId: string,
    dto: UpdateServiceListingDto,
  ): Promise<ServiceListing> {
    return this.listingProvider.update(id, tutorUserId, dto);
  }

  async publishListing(
    id: string,
    tutorUserId: string,
  ): Promise<ServiceListing> {
    await this.tutorProfileService.assertKycVerified(
      tutorUserId,
      'Tutor KYC verification is required before offering services',
    );

    return this.listingProvider.setStatus(
      id,
      tutorUserId,
      ServiceStatus.PUBLISHED,
    );
  }

  async archiveListing(
    id: string,
    tutorUserId: string,
  ): Promise<ServiceListing> {
    return this.listingProvider.setStatus(
      id,
      tutorUserId,
      ServiceStatus.ARCHIVED,
    );
  }

  async getListing(id: string): Promise<ServiceListing> {
    return this.listingProvider.findById(id);
  }

  async listMyListings(tutorUserId: string): Promise<ServiceListing[]> {
    return this.listingProvider.listByTutor(tutorUserId);
  }

  async searchListings(
    filters: SearchServiceListingsQueryDto,
  ): Promise<ServiceListingSearchResponseDto> {
    return this.listingSearchProvider.search(filters);
  }

  async getAvailability(
    serviceListingId: string,
    date: string,
    durationMinutes: number,
  ): Promise<AvailabilityResponseDto> {
    return this.availabilityProvider.getAvailabilityForListing(
      serviceListingId,
      date,
      durationMinutes,
    );
  }

  /**
   * Booking flow (FRD section 7): select service -> schedule -> funds held in
   * escrow -> tutor accepts. Escrow is funded here, at creation, not on
   * acceptance, matching the flow diagram's ordering.
   */
  async createBooking(
    learnerUserId: string,
    dto: CreateBookingDto,
  ): Promise<BookingDisplayResponseDto> {
    const listing = await this.listingProvider.findPublishedById(
      dto.serviceListingId,
    );
    const scheduledStartAt = new Date(dto.scheduledStartAt);
    const scheduledEndAt = new Date(dto.scheduledEndAt);

    this.validateBookingWindow(scheduledStartAt, scheduledEndAt);

    const bookingData: Partial<Booking> = {
      serviceListingId: listing.id,
      learnerUserId,
      tutorUserId: listing.tutorUserId,
      bookingType: dto.bookingType,
      scheduledStartAt,
      scheduledEndAt,
      timezone: listing.timezone,
      price: listing.price,
      currency: listing.currency,
      commissionPercent: DEFAULT_COMMISSION_PERCENT.toString(),
    };

    let booking: Booking;

    if (this.dataSource) {
      booking = await this.dataSource.transaction(async (manager) => {
        await manager.getRepository(TutorProfile).findOne({
          where: { id: listing.tutorProfileId },
          lock: { mode: 'pessimistic_write' },
        });

        if (this.tutorAvailabilityService) {
          await this.tutorAvailabilityService.assertSlotAvailable(
            listing.tutorProfileId,
            scheduledStartAt,
            scheduledEndAt,
          );
        }

        const conflicts = await this.bookingProvider.listActiveForTutorInRange(
          listing.tutorUserId,
          scheduledStartAt,
          scheduledEndAt,
          manager,
        );

        if (conflicts.length > 0) {
          throw new ConflictException('That time slot was just taken');
        }

        return this.bookingProvider.create(bookingData, manager);
      });
    } else {
      if (this.tutorAvailabilityService) {
        await this.tutorAvailabilityService.assertSlotAvailable(
          listing.tutorProfileId,
          scheduledStartAt,
          scheduledEndAt,
        );
      }

      const conflicts = await this.bookingProvider.listActiveForTutorInRange(
        listing.tutorUserId,
        scheduledStartAt,
        scheduledEndAt,
      );

      if (conflicts.length > 0) {
        throw new ConflictException('That time slot was just taken');
      }

      booking = await this.bookingProvider.create(bookingData);
    }

    const escrowHold = await this.walletService.createEscrowHold({
      payerUserId: learnerUserId,
      payeeUserId: listing.tutorUserId,
      currency: listing.currency,
      amount: listing.price,
      commissionPercent: DEFAULT_COMMISSION_PERCENT,
      relatedEntityType: 'booking',
      relatedEntityId: booking.id,
    });

    await this.communicationService.createWorkspaceForEntity(
      'booking',
      booking.id,
      [learnerUserId, listing.tutorUserId],
    );

    const displayBooking = await this.bookingProvider.attachEscrowHold(
      booking.id,
      escrowHold.id,
    );
    return toBookingDisplayResponse(displayBooking);
  }

  async acceptBooking(
    id: string,
    tutorUserId: string,
  ): Promise<BookingDisplayResponseDto> {
    const booking = await this.bookingProvider.accept(id, tutorUserId);
    return toBookingDisplayResponse(booking);
  }

  async declineBooking(
    id: string,
    tutorUserId: string,
    reason?: string,
  ): Promise<BookingDisplayResponseDto> {
    const booking = await this.bookingProvider.decline(id, tutorUserId, reason);

    if (booking.escrowHoldId) {
      await this.walletService.refundEscrow(
        booking.escrowHoldId,
        'Booking declined by tutor',
      );
    }

    return toBookingDisplayResponse(booking);
  }

  async cancelBooking(
    id: string,
    userId: string,
    reason?: string,
  ): Promise<BookingDisplayResponseDto> {
    const booking = await this.bookingProvider.cancel(id, userId, reason);

    if (booking.escrowHoldId) {
      await this.walletService.refundEscrow(
        booking.escrowHoldId,
        reason ?? 'Booking cancelled',
      );
    }

    return toBookingDisplayResponse(booking);
  }

  /**
   * Two-party confirmation (see BookingLifecycleProvider.complete). The
   * booking only becomes COMPLETED after BOTH the learner and the tutor have
   * confirmed, and escrow is released only at that point - never by a single
   * unilateral call.
   */
  async completeBooking(
    id: string,
    userId: string,
  ): Promise<BookingDisplayResponseDto> {
    const booking = await this.bookingProvider.complete(id, userId);
    await this.releaseEscrowIfCompleted(booking);
    return toBookingDisplayResponse(booking);
  }

  private validateBookingWindow(
    scheduledStartAt: Date,
    scheduledEndAt: Date,
  ): void {
    if (
      Number.isNaN(scheduledStartAt.getTime()) ||
      Number.isNaN(scheduledEndAt.getTime())
    ) {
      throw new BadRequestException('Invalid scheduled start or end time');
    }

    if (scheduledStartAt.getTime() <= Date.now()) {
      throw new BadRequestException('scheduledStartAt must be in the future');
    }

    const durationMs = scheduledEndAt.getTime() - scheduledStartAt.getTime();

    if (durationMs <= 0) {
      throw new BadRequestException(
        'scheduledEndAt must be after scheduledStartAt',
      );
    }

    if (durationMs % 60_000 !== 0) {
      throw new BadRequestException(
        'Booking duration must be in whole minutes',
      );
    }

    const durationMinutes = durationMs / 60_000;

    if (durationMinutes < 15 || durationMinutes > 240) {
      throw new BadRequestException(
        'Booking duration must be between 15 and 240 minutes',
      );
    }
  }

  private async releaseEscrowIfCompleted(booking: Booking): Promise<void> {
    if (booking.status === BookingStatus.COMPLETED && booking.escrowHoldId) {
      await this.walletService.releaseEscrow(
        booking.escrowHoldId,
        EscrowReleaseTrigger.SESSION_COMPLETED,
      );
    }
  }

  async disputeBooking(
    id: string,
    userId: string,
    reason: string,
  ): Promise<Dispute> {
    return this.disputeOrchestratorProvider.createBookingDispute(
      userId,
      id,
      reason,
    );
  }

  async getBooking(id: string): Promise<BookingDisplayResponseDto> {
    const booking = await this.bookingProvider.findByIdWithRelations(id);
    return toBookingDisplayResponse(booking);
  }

  async listMyBookings(userId: string): Promise<BookingDisplayResponseDto[]> {
    const bookings = await this.bookingProvider.listForUser(userId);
    return bookings.map(toBookingDisplayResponse);
  }
}
