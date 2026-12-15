import { ApiProperty } from '@nestjs/swagger';
import { Proposal } from '../entities/proposal.entity';
import { ProposalStatus } from '../enums/proposal-status.enum';
import { type IProposedMilestone } from '../interfaces/proposed-milestone.interface';
import { UserSummaryDto } from '../../common/dtos/user-summary.dto';
import {
  OpportunityResponseDto,
  toOpportunityResponse,
} from './opportunity-response.dto';

export class ProposalResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  opportunityId: string;

  @ApiProperty({ type: OpportunityResponseDto })
  opportunity: OpportunityResponseDto;

  @ApiProperty()
  expertUserId: string;

  @ApiProperty({ type: UserSummaryDto })
  expertUser: UserSummaryDto;

  @ApiProperty()
  coverLetter: string;

  @ApiProperty()
  technicalApproach: string;

  @ApiProperty({ nullable: true, type: String })
  timeline: string | null;

  @ApiProperty()
  budget: string;

  @ApiProperty({ type: [Object] })
  proposedMilestones: IProposedMilestone[];

  @ApiProperty({ type: [String] })
  portfolioRefs: string[];

  @ApiProperty({ enum: ProposalStatus })
  status: ProposalStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export function toProposalResponse(proposal: Proposal): ProposalResponseDto {
  const dto = new ProposalResponseDto();
  dto.id = proposal.id;
  dto.opportunityId = proposal.opportunityId;
  dto.opportunity = toOpportunityResponse(proposal.opportunity);
  dto.expertUserId = proposal.expertUserId;
  dto.expertUser = UserSummaryDto.fromUser(proposal.expertUser);
  dto.coverLetter = proposal.coverLetter;
  dto.technicalApproach = proposal.technicalApproach;
  dto.timeline = proposal.timeline ?? null;
  dto.budget = proposal.budget;
  dto.proposedMilestones = proposal.proposedMilestones ?? [];
  dto.portfolioRefs = proposal.portfolioRefs ?? [];
  dto.status = proposal.status;
  dto.createdAt = proposal.createdAt;
  dto.updatedAt = proposal.updatedAt;
  return dto;
}
