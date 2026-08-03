import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsOptional, IsUrl } from 'class-validator';

export class SubmitMilestoneDto {
  @ApiProperty({ type: [String], required: false })
  @IsOptional() 
  @IsArray() 
  @IsUrl({}, { each: true }) 
  deliverableUrls?: string[];
}