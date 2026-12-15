import { ApiProperty } from '@nestjs/swagger';
import { Contract } from '../entities/contract.entity';
import { ContractStatus } from '../enums/contract-status.enum';
import { IpOwnershipOption } from '../enums/ip-ownership-option.enum';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { UserSummaryDto } from '../../common/dtos/user-summary.dto';
import {
  MilestoneResponseDto,
  toMilestoneResponse,
} from './milestone-response.dto';

export class ContractResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  opportunityId: string;

  @ApiProperty()
  proposalId: string;

  @ApiProperty()
  employerUserId: string;

  @ApiProperty({ type: UserSummaryDto })
  employerUser: UserSummaryDto;

  @ApiProperty()
  expertUserId: string;

  @ApiProperty({ type: UserSummaryDto })
  expertUser: UserSummaryDto;

  @ApiProperty()
  scope: string;

  @ApiProperty({ enum: IpOwnershipOption })
  ipOwnership: IpOwnershipOption;

  @ApiProperty({ enum: CurrencyCode })
  currency: CurrencyCode;

  @ApiProperty()
  totalAmount: string;

  @ApiProperty({ enum: ContractStatus })
  status: ContractStatus;

  @ApiProperty({ nullable: true, type: Date })
  completedAt: Date | null;

  @ApiProperty({ nullable: true, type: Date })
  terminatedAt: Date | null;

  @ApiProperty({ type: [MilestoneResponseDto] })
  milestones: MilestoneResponseDto[];

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export function toContractResponse(contract: Contract): ContractResponseDto {
  const dto = new ContractResponseDto();
  dto.id = contract.id;
  dto.opportunityId = contract.opportunityId;
  dto.proposalId = contract.proposalId;
  dto.employerUserId = contract.employerUserId;
  dto.employerUser = UserSummaryDto.fromUser(contract.employerUser);
  dto.expertUserId = contract.expertUserId;
  dto.expertUser = UserSummaryDto.fromUser(contract.expertUser);
  dto.scope = contract.scope;
  dto.ipOwnership = contract.ipOwnership;
  dto.currency = contract.currency;
  dto.totalAmount = contract.totalAmount;
  dto.status = contract.status;
  dto.completedAt = contract.completedAt ?? null;
  dto.terminatedAt = contract.terminatedAt ?? null;
  dto.milestones = (contract.milestones ?? []).map(toMilestoneResponse);
  dto.createdAt = contract.createdAt;
  dto.updatedAt = contract.updatedAt;
  return dto;
}
