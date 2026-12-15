import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class DisputeBookingDto {
  @ApiProperty({
    description:
      'Reason the booking is being disputed. Stored as the dispute evidence under the session category.',
    example: 'The tutor did not attend the scheduled session.',
  })
  @IsString()
  reason: string;
}
