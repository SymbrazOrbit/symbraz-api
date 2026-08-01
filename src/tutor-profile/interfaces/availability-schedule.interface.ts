import { DayOfWeek } from '../enums/day-of-week.enum';
import { EngagementType } from '../enums/engagement-type.enum';

export interface IWeeklyAvailabilitySlot {
  day: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface IAvailabilitySchedule {
  timezone: string;
  weeklyHours: IWeeklyAvailabilitySlot[];
  engagementTypes: EngagementType[];
}
