import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { OrganizationSize } from '../enums/organization-size.enum';
import { BranchDto } from './branch.dto';

export class CreateOrganizationDto {
  @ApiProperty({ example: 'Symbraz Labs' })
  @IsString()
  @MaxLength(150)
  name: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  bannerUrl?: string;

  @ApiProperty({ required: false, example: 'In-house engineering and R&D arm' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false, example: 'Software' })
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiProperty({ enum: OrganizationSize, required: false })
  @IsOptional()
  @IsEnum(OrganizationSize)
  size?: OrganizationSize;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  website?: string;

  @ApiProperty({ required: false, example: 'Nigeria' })
  @IsOptional()
  @IsString()
  hqCountry?: string;

  @ApiProperty({ required: false, example: 'FCT' })
  @IsOptional()
  @IsString()
  hqState?: string;

  @ApiProperty({ required: false, example: 'Abuja' })
  @IsOptional()
  @IsString()
  hqCity?: string;

  @ApiProperty({ required: false, example: '12 Independence Ave' })
  @IsOptional()
  @IsString()
  hqAddress?: string;

  @ApiProperty({ type: [BranchDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BranchDto)
  branches?: BranchDto[];

  @ApiProperty({ required: false, example: 'RC-123456' })
  @IsOptional()
  @IsString()
  businessRegistrationNumber?: string;

  @ApiProperty({ required: false, example: 'TIN-987654' })
  @IsOptional()
  @IsString()
  taxId?: string;
}
