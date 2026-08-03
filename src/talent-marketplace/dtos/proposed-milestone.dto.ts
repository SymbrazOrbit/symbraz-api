import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, Matches } from 'class-validator';
import { IProposedMilestone } from '../interfaces/proposed-milestone.interface';

const MONEY = /^\d+(\.\d{1,2})?$/;

export class ProposedMilestoneDto implements IProposedMilestone {
  @ApiProperty() 
  @IsString() 
  title: string;

  @ApiProperty() 
  @IsString() 
  description: string;

  @ApiProperty({ example: '500.00' })
  @IsString()
  @Matches(MONEY)
  amount: string;
  
  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dueDate?: string;
}
