import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { DeliveryMode } from '../../tutor-profile/enums/delivery-mode.enum';
import { EngagementType } from '../../tutor-profile/enums/engagement-type.enum';
import { PricingModel } from '../enums/pricing-model.enum';
import { DifficultyLevel } from '../enums/difficulty-level.enum';
import { IncludedResource } from '../enums/included-resource.enum';
import { CancellationPolicyDto } from './cancellation-policy.dto';

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

export class CreateServiceListingDto {
  @ApiProperty() 
  @IsString() 
  title: string;

  @ApiProperty() 
  @IsString() 
  shortDescription: string;

  @ApiProperty() 
  @IsString() 
  detailedDescription: string;

  @ApiProperty()
  @IsString() 
  category: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  subcategory?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiProperty({ enum: DifficultyLevel, required: false })
  @IsOptional()
  @IsEnum(DifficultyLevel)
  difficulty?: DifficultyLevel;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  prerequisites?: string;

  @ApiProperty({ enum: PricingModel })
  @IsEnum(PricingModel)
  pricingModel: PricingModel;

  @ApiProperty({ example: '25.00' })
  @IsString()
  @Matches(MONEY_PATTERN)
  price: string;

  @ApiProperty({ enum: CurrencyCode })
  @IsEnum(CurrencyCode)
  currency: CurrencyCode;

  @ApiProperty({ enum: DeliveryMode })
  @IsEnum(DeliveryMode)
  deliveryMode: DeliveryMode;

  @ApiProperty({ enum: EngagementType })
  @IsEnum(EngagementType)
  engagementType: EngagementType;

  @ApiProperty({ example: 'Africa/Lagos' }) 
  @IsString() 
  timezone: string;

  @ApiProperty({ example: 1 }) 
  @IsInt() @Min(1) 
  minStudents: number;
  
  @ApiProperty({ example: 1 }) 
  @IsInt() @Min(1) 
  maxStudents: number;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @ApiProperty({ enum: IncludedResource, isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @IsEnum(IncludedResource, { each: true })
  includedResources?: IncludedResource[];

  @ApiProperty({ type: CancellationPolicyDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => CancellationPolicyDto)
  cancellationPolicy?: CancellationPolicyDto;
}
