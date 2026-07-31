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
  @IsString()
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @IsOptional()
  @IsUrl()
  bannerUrl?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  industry?: string;

  @IsOptional()
  @IsEnum(OrganizationSize)
  size?: OrganizationSize;

  @IsOptional()
  @IsUrl()
  website?: string;

  @IsOptional()
  @IsString()
  hqCountry?: string;

  @IsOptional()
  @IsString()
  hqState?: string;

  @IsOptional()
  @IsString()
  hqCity?: string;

  @IsOptional()
  @IsString()
  hqAddress?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BranchDto)
  branches?: BranchDto[];

  @IsOptional()
  @IsString()
  businessRegistrationNumber?: string;

  @IsOptional()
  @IsString()
  taxId?: string;
}