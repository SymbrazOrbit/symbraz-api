import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ProposedMilestoneDto } from './proposed-milestone.dto';

const MONEY = /^\d+(\.\d{1,2})?$/;

export class CreateProposalDto {
  @ApiProperty()
  @IsString()
  coverLetter: string;

  @ApiProperty()
  @IsString()
  technicalApproach: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  timeline?: string;

  @ApiProperty({ example: '2000.00' })
  @IsString()
  @Matches(MONEY)
  budget: string;

  @ApiProperty({ type: [ProposedMilestoneDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProposedMilestoneDto)
  proposedMilestones: ProposedMilestoneDto[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  portfolioRefs?: string[];
}
