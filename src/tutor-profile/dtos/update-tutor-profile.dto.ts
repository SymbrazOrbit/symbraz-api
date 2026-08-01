import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TeachingExperienceDto } from './teaching-experience.dto';
import { AvailabilityScheduleDto } from './availability-schedule.dto';
import { PricingDto } from './pricing.dto';
import { ConsultingExperienceDto } from './consulting-experience.dto';

export class UpdateTutorProfileDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  headline?: string;

  @ApiProperty({ required: false, example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  yearsExperience?: number;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  expertiseAreas?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  industriesServed?: string[];

  @ApiProperty({ type: TeachingExperienceDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => TeachingExperienceDto)
  teachingExperience?: TeachingExperienceDto;

  @ApiProperty({ type: ConsultingExperienceDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => ConsultingExperienceDto)
  consultingExperience?: ConsultingExperienceDto;

  @ApiProperty({ type: AvailabilityScheduleDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => AvailabilityScheduleDto)
  availability?: AvailabilityScheduleDto;

  @ApiProperty({ type: PricingDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => PricingDto)
  pricing?: PricingDto;
}
