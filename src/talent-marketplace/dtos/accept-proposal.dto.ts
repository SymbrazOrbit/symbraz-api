import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { IpOwnershipOption } from '../enums/ip-ownership-option.enum';
import { ProposedMilestoneDto } from './proposed-milestone.dto';

export class AcceptProposalDto {
  @ApiProperty() @IsString() 
  scope: string;

  @ApiProperty({ enum: IpOwnershipOption }) 
  @IsEnum(IpOwnershipOption) 
  ipOwnership: IpOwnershipOption;

  @ApiProperty({
    type: [ProposedMilestoneDto],
    description: 'Final agreed milestones, funded into escrow immediately on acceptance',
  })
  @IsArray() @ValidateNested({ each: true }) @Type(() => ProposedMilestoneDto)
  milestones: ProposedMilestoneDto[];
}