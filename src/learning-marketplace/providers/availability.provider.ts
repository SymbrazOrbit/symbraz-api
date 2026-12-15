import { BadRequestException, Injectable } from '@nestjs/common';
import { TutorProfileService } from '../../tutor-profile/tutor-profile.service';
import { ServiceListingProvider } from './service-listing.provider';
import { BookingLifecycleProvider } from './booking-lifecycle.provider';
import { TutorAvailabilityService } from '../../tutor-availability/tutor-availability.service';
import { type AvailabilityResponseDto } from '../../tutor-availability/dtos/availability-slots-response.dto';

@Injectable()
export class AvailabilityProvider {
  constructor(
    private readonly tutorProfileService: TutorProfileService,
    private readonly listingProvider: ServiceListingProvider,
    private readonly bookingProvider: BookingLifecycleProvider,
    private readonly tutorAvailabilityService: TutorAvailabilityService,
  ) {}

  async getAvailabilityForListing(
    serviceListingId: string,
    date: string,
    durationMinutes: number,
  ): Promise<AvailabilityResponseDto> {
    const listing =
      await this.listingProvider.findPublishedById(serviceListingId);
    const tutorProfile = await this.tutorProfileService.getFullProfileById(
      listing.tutorProfileId,
    );

    const requestedDate = new Date(`${date}T00:00:00.000Z`);

    if (Number.isNaN(requestedDate.getTime())) {
      throw new BadRequestException('Invalid date');
    }

    const rangeStart = new Date(requestedDate.getTime() - 24 * 60 * 60_000);
    const rangeEnd = new Date(requestedDate.getTime() + 48 * 60 * 60_000);

    const existingBookings =
      await this.bookingProvider.listActiveForTutorInRange(
        listing.tutorUserId,
        rangeStart,
        rangeEnd,
      );

    return this.tutorAvailabilityService.getSlots(
      listing.tutorProfileId,
      date,
      durationMinutes,
      existingBookings,
      tutorProfile.availability,
      listing.timezone,
    );
  }
}
