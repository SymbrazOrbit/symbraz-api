import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { DisputeCategory } from '../enums/dispute-category.enum';

export class CreateDisputeDto {
  @ApiProperty({ enum: DisputeCategory })
  @IsEnum(DisputeCategory)
  category: DisputeCategory;

  @ApiProperty() 
  @IsString() 
  relatedEntityType: string;

  @ApiProperty() 
  @IsUUID() 
  relatedEntityId: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  escrowHoldId?: string;

  @ApiProperty() 
  @IsString() 
  evidence: string;
}
