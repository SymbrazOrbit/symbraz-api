import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';
import { ICancellationPolicy } from '../interfaces/cancellation-policy.interface';

export class CancellationPolicyDto implements ICancellationPolicy {
  @ApiProperty({ example: 24 })
  @IsInt()
  @Min(0)
  freeCancellationHours: number;

  @ApiProperty({ example: 20 })
  @IsInt()
  @Min(0)
  lateCancelFeePercent: number;

  @ApiProperty({ example: 50 })
  @IsInt()
  @Min(0)
  noShowPenaltyPercent: number;
}
