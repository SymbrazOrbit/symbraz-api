import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { DayOfWeek } from '../../tutor-profile/enums/day-of-week.enum';

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateAvailabilityRuleDto {
  @ApiProperty({ enum: DayOfWeek, example: DayOfWeek.MONDAY })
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
  @Matches(TIME_PATTERN, {
    message: 'endTime must be in HH:mm 24-hour format',
  })
  endTime: string;

  @ApiPropertyOptional({
    example: 'Africa/Lagos',
    description: 'IANA timezone for this weekly rule',
  })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
