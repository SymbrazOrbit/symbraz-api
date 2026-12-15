import { ApiProperty } from '@nestjs/swagger';
import { Milestone } from '../entities/milestone.entity';
import { MilestoneStatus } from '../enums/milestone-status.enum';

export class MilestoneResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  contractId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty()
  amount: string;

  @ApiProperty({ nullable: true, type: Date })
  dueDate: Date | null;

  @ApiProperty({ enum: MilestoneStatus })
  status: MilestoneStatus;

  @ApiProperty({ nullable: true, type: String })
  escrowHoldId: string | null;

  @ApiProperty({ type: [String] })
  deliverableUrls: string[];

  @ApiProperty({ nullable: true, type: Date })
  submittedAt: Date | null;

  @ApiProperty({ nullable: true, type: Date })
  approvedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export function toMilestoneResponse(
  milestone: Milestone,
): MilestoneResponseDto {
  const dto = new MilestoneResponseDto();
  dto.id = milestone.id;
  dto.contractId = milestone.contractId;
  dto.title = milestone.title;
  dto.description = milestone.description;
  dto.amount = milestone.amount;
  dto.dueDate = milestone.dueDate ?? null;
  dto.status = milestone.status;
  dto.escrowHoldId = milestone.escrowHoldId ?? null;
  dto.deliverableUrls = milestone.deliverableUrls ?? [];
  dto.submittedAt = milestone.submittedAt ?? null;
  dto.approvedAt = milestone.approvedAt ?? null;
  dto.createdAt = milestone.createdAt;
  dto.updatedAt = milestone.updatedAt;
  return dto;
}
