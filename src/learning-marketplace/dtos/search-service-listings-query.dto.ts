import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { DeliveryMode } from '../../tutor-profile/enums/delivery-mode.enum';

const SORT_OPTIONS = [
  'relevance',
  'price-low',
  'price-high',
  'newest',
] as const;

export type ServiceListingSortOption = (typeof SORT_OPTIONS)[number];

export class SearchServiceListingsQueryDto {
  @ApiPropertyOptional({
    description:
      'Free-text search across listing title, short description and tags',
  })
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({
    description: "Restrict results to one tutor's listings",
  })
  @IsOptional()
  @IsString()
  tutorProfileId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ enum: DeliveryMode })
  @IsOptional()
  @IsEnum(DeliveryMode)
  deliveryMode?: DeliveryMode;

  @ApiPropertyOptional({
    description: 'Matches listings that include this language',
  })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ enum: SORT_OPTIONS, default: 'relevance' })
  @IsOptional()
  @IsIn(SORT_OPTIONS)
  sortBy?: ServiceListingSortOption;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 12;
}