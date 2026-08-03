import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { OpportunityType } from '../enums/opportunity-type.enum';
import { RemoteType } from '../enums/remote-type.enum';
import { IpOwnershipOption } from '../enums/ip-ownership-option.enum';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';

const MONEY = /^\d+(\.\d{1,2})?$/;

export class CreateOpportunityDto {
  @ApiProperty({ enum: OpportunityType })
  @IsEnum(OpportunityType)
  type: OpportunityType;

  @ApiProperty() 
  @IsString() 
  title: string;

  @ApiProperty() 
  @IsString() 
  description: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  objectives?: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  requiredSkills: string[];

  @ApiProperty({ required: false }) 
  @IsOptional() 
  @IsString() 
  industry?: string;

  @ApiProperty({ required: false, example: '1000.00' })
  @IsOptional()
  @IsString()
  @Matches(MONEY)
  budgetMin?: string;

  @ApiProperty({ required: false, example: '5000.00' })
  @IsOptional()
  @IsString()
  @Matches(MONEY)
  budgetMax?: string;

  @ApiProperty({ enum: CurrencyCode })
  @IsEnum(CurrencyCode)
  currency: CurrencyCode;

  @ApiProperty({ required: false }) 
  @IsOptional() @IsString() 
  timeline?: string;

  @ApiProperty({ required: false }) 
  @IsOptional() @IsString() 
  location?: string;
  
  @ApiProperty({ enum: RemoteType }) 
  @IsEnum(RemoteType) 
  remoteType: RemoteType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  experienceRequirement?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  educationRequirement?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languageRequirements?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  deadline?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  evaluationCriteria?: string;

  @ApiProperty({ example: 1 }) 
  @IsInt() 
  @Min(1) 
  numberOfExpertsNeeded: number;
  
  @ApiProperty({ enum: IpOwnershipOption })
  @IsEnum(IpOwnershipOption)
  ipOwnershipOption: IpOwnershipOption;
}
