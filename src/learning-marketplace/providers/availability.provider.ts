import { BadRequestException, Injectable } from '@nestjs/common';
import { TutorProfileService } from '../../tutor-profile/tutor-profile.service';
import { DayOfWeek } from '../../tutor-profile/enums/day-of-week.enum';
import { ServiceListingProvider } from './service-listing.provider';
import { BookingLifecycleProvider } from './booking-lifecycle.provider';
import {
  AvailabilityResponseDto,
  AvailabilitySlotDto,
} from '../dtos/availability-slot-response.dto';

const DAY_INDEX_TO_ENUM: DayOfWeek[] = [
  DayOfWeek.SUNDAY,
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
];

@Injectable()
export class AvailabilityProvider {
  constructor(
    private readonly tutorProfileService: TutorProfileService,
    private readonly listingProvider: ServiceListingProvider,
    private readonly bookingProvider: BookingLifecycleProvider,
  ) {}

  /**
   * NOTE: this treats the tutor's weeklyHours start/end times as clock times
   * on the requested calendar date directly, it does not do real timezone
   * conversion (no tz-database library is in this project yet, e.g. luxon).
   * Good enough to unblock the booking flow; revisit once proper timezone
   * handling is added, matching FRD section 7's "auto timezone conversion,
   * both local times shown before confirmation" requirement.
   */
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

    const timezone =
      listing.timezone ?? tutorProfile.availability?.timezone ?? 'UTC';
    const weeklyHours = tutorProfile.availability?.weeklyHours ?? [];

    const requestedDate = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(requestedDate.getTime())) {
      throw new BadRequestException('Invalid date');
    }

    const dayOfWeek = DAY_INDEX_TO_ENUM[requestedDate.getUTCDay()];
    const daySlots = weeklyHours.filter((slot) => slot.day === dayOfWeek);

    const dayStart = new Date(`${date}T00:00:00.000Z`);
    const dayEnd = new Date(`${date}T23:59:59.999Z`);

    const existingBookings =
      await this.bookingProvider.listActiveForTutorInRange(
        listing.tutorUserId,
        dayStart,
        dayEnd,
      );

    const slots: AvailabilitySlotDto[] = [];

    for (const window of daySlots) {
      const windowStart = new Date(`${date}T${window.startTime}:00.000Z`);
      const windowEnd = new Date(`${date}T${window.endTime}:00.000Z`);
      const durationMs = durationMinutes * 60_000;

      let cursor = windowStart;
      while (cursor.getTime() + durationMs <= windowEnd.getTime()) {
        const slotStart = new Date(cursor);
        const slotEnd = new Date(cursor.getTime() + durationMs);

        const overlaps = existingBookings.some(
          (booking) =>
            slotStart < booking.scheduledEndAt &&
            slotEnd > booking.scheduledStartAt,
        );

        slots.push({
          startAt: slotStart.toISOString(),
          endAt: slotEnd.toISOString(),
          available: !overlaps,
        });

        cursor = new Date(cursor.getTime() + durationMs);
      }
    }

    return { date, timezone, slots };
  }
}