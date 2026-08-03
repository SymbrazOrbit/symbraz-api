import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';
import { DisputeResolution } from '../enums/dispute-resolution.enum';

export class ResolveDisputeDto {
  @ApiProperty({
    enum: DisputeResolution,
    description:
      'Direction of the resolution: releases the escrow to the payee, or refunds the payer. ' +
      'Determines the reconciled status of the related booking or milestone.',
    example: DisputeResolution.RELEASE_TO_PAYEE,
  })
  @IsEnum(DisputeResolution)
  resolution: DisputeResolution;

  @ApiProperty({
    description:
      'Decision notes recorded against the dispute and kept in the audit trail',
    example:
      'Deliverables were partially completed; funds released to the expert for the work done.',
  })
  @IsString()
  notes: string;
}
