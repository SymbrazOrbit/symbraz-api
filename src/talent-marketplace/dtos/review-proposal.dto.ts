import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ProposalStatus } from '../enums/proposal-status.enum';

export class ReviewProposalDto {
  @ApiProperty({ enum: ProposalStatus, description: 'shortlisted, rejected, or revision_requested only' })
  @IsEnum(ProposalStatus)
  status: ProposalStatus;
}