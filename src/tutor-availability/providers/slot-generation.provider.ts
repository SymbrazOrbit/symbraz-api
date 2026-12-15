import { BadRequestException, Injectable } from '@nestjs/common';
import { AvailabilitySlotDto } from '../dtos/availability-slots-response.dto';
import { AvailabilityExceptionType } from '../entities/availability-exception.entity';
import {
  AvailabilityWindow,
  SlotGenerationInput,
} from '../interfaces/availability-window.interface';
import { TimezoneProvider } from './timezone.provider';

@Injectable()
export class SlotGenerationProvider {
  constructor(private readonly timezoneProvider: TimezoneProvider) {}

  generateSlots(input: SlotGenerationInput): AvailabilitySlotDto[] {
    const {
      date,
      durationMinutes,
      timezone,
      windows,
      exceptions = [],
      existingBookings = [],
    } = input;

    this.timezoneProvider.assertValidDate(date);
    this.timezoneProvider.assertValidTimezone(timezone);

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 240
    ) {
      throw new BadRequestException('Invalid slot duration');
    }

    if (
      exceptions.some(
        (exception) =>
          String(exception.type) ===
          String(AvailabilityExceptionType.UNAVAILABLE),
      )
    ) {
      return [];
    }

    const customHours = exceptions.filter(
      (exception) =>
        String(exception.type) ===
          String(AvailabilityExceptionType.CUSTOM_HOURS) &&
        exception.startTime &&
        exception.endTime,
    );

    const effectiveWindows: AvailabilityWindow[] =
      customHours.length > 0
        ? customHours.map((exception) => ({
            startTime: exception.startTime as string,
            endTime: exception.endTime as string,
            timezone,
          }))
        : windows;

    const durationMs = durationMinutes * 60_000;
    const slots: AvailabilitySlotDto[] = [];
    const seen = new Set<string>();

    const sortedWindows = [...effectiveWindows].sort((first, second) =>
      first.startTime.localeCompare(second.startTime),
    );

    for (const window of sortedWindows) {
      const windowTimezone = window.timezone ?? timezone;
      this.timezoneProvider.assertValidTimezone(windowTimezone);

      const windowStart = this.timezoneProvider.toUtc(
        date,
        window.startTime,
        windowTimezone,
      );
      const windowEnd = this.timezoneProvider.toUtc(
        date,
        window.endTime,
        windowTimezone,
      );

      if (windowEnd.getTime() <= windowStart.getTime()) {
        continue;
      }

      for (
        let cursor = windowStart.getTime();
        cursor + durationMs <= windowEnd.getTime();
        cursor += durationMs
      ) {
        const slotStart = new Date(cursor);
        const slotEnd = new Date(cursor + durationMs);
        const key = `${slotStart.toISOString()}|${slotEnd.toISOString()}`;

        if (seen.has(key)) {
          continue;
        }

        seen.add(key);

        const overlaps = existingBookings.some((booking) => {
          const bookingStart = new Date(booking.scheduledStartAt).getTime();
          const bookingEnd = new Date(booking.scheduledEndAt).getTime();

          return (
            slotStart.getTime() < bookingEnd && slotEnd.getTime() > bookingStart
          );
        });

        slots.push({
          startAt: slotStart.toISOString(),
          endAt: slotEnd.toISOString(),
          available: !overlaps,
        });
      }
    }

    return slots.sort((first, second) =>
      first.startAt.localeCompare(second.startAt),
    );
  }

  generate(input: SlotGenerationInput): AvailabilitySlotDto[] {
    return this.generateSlots(input);
  }
}
