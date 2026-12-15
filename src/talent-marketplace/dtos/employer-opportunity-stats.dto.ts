import { ApiProperty } from '@nestjs/swagger';
import { ProposalStatus } from '../enums/proposal-status.enum';

export class EmployerOpportunityStatsDto {
  @ApiProperty()
  openPositions: number;

  @ApiProperty()
  filled: number;

  @ApiProperty()
  totalProposals: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    example: {
      submitted: 3,
      shortlisted: 1,
      accepted: 1,
      rejected: 2,
      revision_requested: 0,
      withdrawn: 1,
    },
  })
  proposalsByStatus: Record<ProposalStatus, number>;
}
