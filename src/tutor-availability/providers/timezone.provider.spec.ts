import { BadRequestException } from '@nestjs/common';
import { DayOfWeek } from '../../tutor-profile/enums/day-of-week.enum';
import { TimezoneProvider } from './timezone.provider';

describe('TimezoneProvider', () => {
  const provider = new TimezoneProvider();

  it('converts local tutoring hours in Africa/Lagos to UTC', () => {
    expect(
      provider.toUtc('2026-08-10', '09:00', 'Africa/Lagos').toISOString(),
    ).toBe('2026-08-10T08:00:00.000Z');
    expect(
      provider.toUtc('2026-08-10', '17:00', 'Africa/Lagos').toISOString(),
    ).toBe('2026-08-10T16:00:00.000Z');
  });

  it('handles America/New_York daylight saving offsets', () => {
    expect(
      provider.toUtc('2026-01-15', '09:00', 'America/New_York').toISOString(),
    ).toBe('2026-01-15T14:00:00.000Z');
    expect(
      provider.toUtc('2026-07-15', '09:00', 'America/New_York').toISOString(),
    ).toBe('2026-07-15T13:00:00.000Z');
  });

  it('maps local dates to the right day of week', () => {
    expect(provider.getDayOfWeek('2026-08-10', 'Africa/Lagos')).toBe(
      DayOfWeek.MONDAY,
    );
    expect(provider.getDayOfWeek('2026-08-16', 'Africa/Lagos')).toBe(
      DayOfWeek.SUNDAY,
    );
  });

  it('rejects invalid timezones and dates', () => {
    expect(() => provider.assertValidTimezone('Not/AZone')).toThrow(
      BadRequestException,
    );
    expect(() => provider.assertValidDate('2026-02-30')).toThrow(
      BadRequestException,
    );
  });
});
