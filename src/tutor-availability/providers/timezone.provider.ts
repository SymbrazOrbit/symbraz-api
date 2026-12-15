import { BadRequestException, Injectable } from '@nestjs/common';
import { DateTime, IANAZone } from 'luxon';
import { DayOfWeek } from '../../tutor-profile/enums/day-of-week.enum';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const DAY_BY_WEEKDAY: Record<number, DayOfWeek> = {
  1: DayOfWeek.MONDAY,
  2: DayOfWeek.TUESDAY,
  3: DayOfWeek.WEDNESDAY,
  4: DayOfWeek.THURSDAY,
  5: DayOfWeek.FRIDAY,
  6: DayOfWeek.SATURDAY,
  7: DayOfWeek.SUNDAY,
};

@Injectable()
export class TimezoneProvider {
  isValidTimezone(timezone: string): boolean {
    return (
      typeof timezone === 'string' &&
      timezone.trim().length > 0 &&
      IANAZone.isValidZone(timezone)
    );
  }

  assertValidTimezone(timezone: string): void {
    if (!this.isValidTimezone(timezone)) {
      throw new BadRequestException(`Invalid IANA timezone: ${timezone}`);
    }
  }

  assertValidDate(date: string): void {
    this.parseDate(date, 'UTC');
  }

  getDayOfWeek(date: string, timezone: string): DayOfWeek {
    const day = this.parseDate(date, timezone);
    return DAY_BY_WEEKDAY[day.weekday];
  }

  toUtc(date: string, time: string, timezone: string): Date {
    this.parseDate(date, timezone);

    if (!TIME_PATTERN.test(time)) {
      throw new BadRequestException('Time must be in HH:mm 24-hour format');
    }

    const dateTime = DateTime.fromISO(`${date}T${time}`, {
      zone: timezone,
      setZone: true,
    });

    if (!dateTime.isValid) {
      throw new BadRequestException('Invalid date or time');
    }

    return dateTime.toUTC().toJSDate();
  }

  getLocalDate(date: Date, timezone: string): string {
    this.assertValidTimezone(timezone);

    const localDate = DateTime.fromJSDate(date, { zone: timezone }).toISODate();

    if (!localDate) {
      throw new BadRequestException('Invalid date');
    }

    return localDate;
  }

  getTodayInTimezone(timezone: string): string {
    this.assertValidTimezone(timezone);

    const today = DateTime.now().setZone(timezone).toISODate();

    if (!today) {
      throw new BadRequestException('Invalid date');
    }

    return today;
  }

  getDayBoundsUtc(date: string, timezone: string): { start: Date; end: Date } {
    const localDate = this.parseDate(date, timezone);

    return {
      start: localDate.startOf('day').toUTC().toJSDate(),
      end: localDate.plus({ days: 1 }).startOf('day').toUTC().toJSDate(),
    };
  }

  private parseDate(date: string, timezone: string): DateTime {
    this.assertValidTimezone(timezone);

    if (!DATE_PATTERN.test(date)) {
      throw new BadRequestException('Invalid date');
    }

    const parsed = DateTime.fromISO(date, { zone: timezone });

    if (!parsed.isValid || parsed.toISODate() !== date) {
      throw new BadRequestException('Invalid date');
    }

    return parsed;
  }
}
