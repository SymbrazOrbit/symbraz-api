import { DayOfWeek } from '../../tutor-profile/enums/day-of-week.enum';

export interface AvailabilityWindow {
  startTime: string;
  endTime: string;
  timezone?: string;
  day?: DayOfWeek;
}

export type IAvailabilityWindow = AvailabilityWindow;

export interface BookingTimeRange {
  scheduledStartAt: Date | string;
  scheduledEndAt: Date | string;
}

export interface SlotGenerationInput {
  date: string;
  durationMinutes: number;
  timezone: string;
  windows: AvailabilityWindow[];
  exceptions?: Array<{
    type: string;
    startTime?: string | null;
    endTime?: string | null;
  }>;
  existingBookings?: BookingTimeRange[];
}
