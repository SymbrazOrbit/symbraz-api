import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { AvailabilityExceptionType } from '../entities/availability-exception.entity';
import { TIME_PATTERN } from './create-availability-rule.dto';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreateAvailabilityExceptionDto {
  @ApiProperty({ example: '2026-08-10', description: 'Local date YYYY-MM-DD' })
  @IsDateString({ strict: true })
  @Matches(DATE_PATTERN, { message: 'date must be in YYYY-MM-DD format' })
  date: string;

  @ApiProperty({ enum: AvailabilityExceptionType })
  @IsEnum(AvailabilityExceptionType)
  type: AvailabilityExceptionType;

  @ApiPropertyOptional({
    example: '10:00',
    description: 'Required for custom_hours exceptions',
  })
  @IsOptional()
  @IsString()
  @Matches(TIME_PATTERN, {
    message: 'startTime must be in HH:mm 24-hour format',
  })
  startTime?: string;

  @ApiPropertyOptional({
    example: '14:00',
    description: 'Required for custom_hours exceptions',
  })
  @IsOptional()
  @IsString()
  @Matches(TIME_PATTERN, {
    message: 'endTime must be in HH:mm 24-hour format',
  })
  endTime?: string;

  @ApiPropertyOptional({ example: 'Public holiday' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
