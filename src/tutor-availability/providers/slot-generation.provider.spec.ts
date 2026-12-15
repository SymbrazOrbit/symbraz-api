import { AvailabilityExceptionType } from '../entities/availability-exception.entity';
import { SlotGenerationProvider } from './slot-generation.provider';
import { TimezoneProvider } from './timezone.provider';

describe('SlotGenerationProvider', () => {
  const provider = new SlotGenerationProvider(new TimezoneProvider());

  it('generates UTC slots from tutor-local hours', () => {
    const slots = provider.generateSlots({
      date: '2026-08-10',
      durationMinutes: 60,
      timezone: 'Africa/Lagos',
      windows: [{ startTime: '09:00', endTime: '11:00' }],
    });

    expect(slots).toEqual([
      {
        startAt: '2026-08-10T08:00:00.000Z',
        endAt: '2026-08-10T09:00:00.000Z',
        available: true,
      },
      {
        startAt: '2026-08-10T09:00:00.000Z',
        endAt: '2026-08-10T10:00:00.000Z',
        available: true,
      },
    ]);
  });

  it('marks slots overlapping active bookings as unavailable', () => {
    const slots = provider.generateSlots({
      date: '2026-08-10',
      durationMinutes: 60,
      timezone: 'Africa/Lagos',
      windows: [{ startTime: '09:00', endTime: '11:00' }],
      existingBookings: [
        {
          scheduledStartAt: new Date('2026-08-10T08:30:00.000Z'),
          scheduledEndAt: new Date('2026-08-10T09:30:00.000Z'),
        },
      ],
    });

    expect(slots.every((slot) => slot.available)).toBe(false);
  });

  it('returns no slots on an unavailable exception and overrides hours on custom_hours', () => {
    expect(
      provider.generateSlots({
        date: '2026-08-10',
        durationMinutes: 60,
        timezone: 'Africa/Lagos',
        windows: [{ startTime: '09:00', endTime: '17:00' }],
        exceptions: [{ type: AvailabilityExceptionType.UNAVAILABLE }],
      }),
    ).toEqual([]);

    const custom = provider.generateSlots({
      date: '2026-08-10',
      durationMinutes: 60,
      timezone: 'Africa/Lagos',
      windows: [{ startTime: '09:00', endTime: '17:00' }],
      exceptions: [
        {
          type: AvailabilityExceptionType.CUSTOM_HOURS,
          startTime: '10:00',
          endTime: '12:00',
        },
      ],
    });

    expect(custom.map((slot) => slot.startAt)).toEqual([
      '2026-08-10T09:00:00.000Z',
      '2026-08-10T10:00:00.000Z',
    ]);
  });
});
