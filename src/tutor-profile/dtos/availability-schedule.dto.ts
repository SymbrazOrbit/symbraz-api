import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { EngagementType } from '../enums/engagement-type.enum';
import { IAvailabilitySchedule } from '../interfaces/availability-schedule.interface';
import { WeeklyAvailabilitySlotDto } from './weekly-availability-slot.dto';

export class AvailabilityScheduleDto implements IAvailabilitySchedule {
  @ApiProperty({ example: 'Africa/Lagos' })
  @IsString()
  timezone: string;

  @ApiProperty({ type: [WeeklyAvailabilitySlotDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WeeklyAvailabilitySlotDto)
  weeklyHours: WeeklyAvailabilitySlotDto[];

  @ApiProperty({ enum: EngagementType, isArray: true })
  @IsArray()
  @IsEnum(EngagementType, { each: true })
  engagementTypes: EngagementType[];
}
