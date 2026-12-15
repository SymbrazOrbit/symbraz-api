import { ApiProperty } from '@nestjs/swagger';
import { Opportunity } from '../entities/opportunity.entity';
import { OpportunityType } from '../enums/opportunity-type.enum';
import { OpportunityStatus } from '../enums/opportunity-status.enum';
import { RemoteType } from '../enums/remote-type.enum';
import { IpOwnershipOption } from '../enums/ip-ownership-option.enum';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { UserSummaryDto } from '../../common/dtos/user-summary.dto';

export class OpportunityResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  employerUserId: string;

  @ApiProperty({ type: UserSummaryDto })
  employerUser: UserSummaryDto;

  @ApiProperty({ enum: OpportunityType })
  type: OpportunityType;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ nullable: true, type: String })
  objectives: string | null;

  @ApiProperty({ type: [String] })
  requiredSkills: string[];

  @ApiProperty({ nullable: true, type: String })
  industry: string | null;

  @ApiProperty({ nullable: true, type: String })
  budgetMin: string | null;

  @ApiProperty({ nullable: true, type: String })
  budgetMax: string | null;

  @ApiProperty({ enum: CurrencyCode })
  currency: CurrencyCode;

  @ApiProperty({ nullable: true, type: String })
  timeline: string | null;

  @ApiProperty({ nullable: true, type: String })
  location: string | null;

  @ApiProperty({ enum: RemoteType })
  remoteType: RemoteType;

  @ApiProperty({ nullable: true, type: String })
  experienceRequirement: string | null;

  @ApiProperty({ nullable: true, type: String })
  educationRequirement: string | null;

  @ApiProperty({ type: [String] })
  languageRequirements: string[];

  @ApiProperty({ nullable: true, type: Date })
  deadline: Date | null;

  @ApiProperty({ nullable: true, type: String })
  evaluationCriteria: string | null;

  @ApiProperty()
  numberOfExpertsNeeded: number;

  @ApiProperty({ enum: IpOwnershipOption })
  ipOwnershipOption: IpOwnershipOption;

  @ApiProperty({ enum: OpportunityStatus })
  status: OpportunityStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export function toOpportunityResponse(
  opportunity: Opportunity,
): OpportunityResponseDto {
  const dto = new OpportunityResponseDto();
  dto.id = opportunity.id;
  dto.employerUserId = opportunity.employerUserId;
  dto.employerUser = UserSummaryDto.fromUser(opportunity.employerUser);
  dto.type = opportunity.type;
  dto.title = opportunity.title;
  dto.description = opportunity.description;
  dto.objectives = opportunity.objectives ?? null;
  dto.requiredSkills = opportunity.requiredSkills ?? [];
  dto.industry = opportunity.industry ?? null;
  dto.budgetMin = opportunity.budgetMin ?? null;
  dto.budgetMax = opportunity.budgetMax ?? null;
  dto.currency = opportunity.currency;
  dto.timeline = opportunity.timeline ?? null;
  dto.location = opportunity.location ?? null;
  dto.remoteType = opportunity.remoteType;
  dto.experienceRequirement = opportunity.experienceRequirement ?? null;
  dto.educationRequirement = opportunity.educationRequirement ?? null;
  dto.languageRequirements = opportunity.languageRequirements ?? [];
  dto.deadline = opportunity.deadline ?? null;
  dto.evaluationCriteria = opportunity.evaluationCriteria ?? null;
  dto.numberOfExpertsNeeded = opportunity.numberOfExpertsNeeded;
  dto.ipOwnershipOption = opportunity.ipOwnershipOption;
  dto.status = opportunity.status;
  dto.createdAt = opportunity.createdAt;
  dto.updatedAt = opportunity.updatedAt;
  return dto;
}
