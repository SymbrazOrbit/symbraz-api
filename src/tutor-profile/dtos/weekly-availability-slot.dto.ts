import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, Matches } from 'class-validator';
import { DayOfWeek } from '../enums/day-of-week.enum';
import { IWeeklyAvailabilitySlot } from '../interfaces/availability-schedule.interface';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export class WeeklyAvailabilitySlotDto implements IWeeklyAvailabilitySlot {
  @ApiProperty({ enum: DayOfWeek })
  @IsEnum(DayOfWeek)
  day: DayOfWeek;

  @ApiProperty({ example: '09:00', description: '24-hour HH:mm' })
  @IsString()
  @Matches(TIME_PATTERN, {
    message: 'startTime must be in HH:mm 24-hour format',
  })
  startTime: string;

  @ApiProperty({ example: '17:00', description: '24-hour HH:mm' })
  @IsString()
  @Matches(TIME_PATTERN, { message: 'endTime must be in HH:mm 24-hour format' })
  endTime: string;
}
