import { ApiProperty } from '@nestjs/swagger';
import { AvailabilityRule } from '../entities/availability-rule.entity';
import { AvailabilityException } from '../entities/availability-exception.entity';

export class MyAvailabilityResponseDto {
  @ApiProperty({ type: [AvailabilityRule] })
  rules: AvailabilityRule[];

  @ApiProperty({ type: [AvailabilityException] })
  exceptions: AvailabilityException[];
}
