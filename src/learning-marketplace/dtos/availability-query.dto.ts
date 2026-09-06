import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class AvailabilityQueryDto {
  @ApiProperty({
    example: '2026-08-10',
    description: 'Date to fetch open slots for, in the tutor listing timezone',
  })
  @IsDateString({ strict: true })
  date: string;

  @ApiPropertyOptional({
    example: 60,
    default: 60,
    description: 'Slot length in minutes',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(15)
  @Max(240)
  durationMinutes?: number = 60;
}