import { ApiProperty } from '@nestjs/swagger';

export class AvailabilitySlotDto {
  @ApiProperty({ example: '2026-08-10T09:00:00.000Z' })
  startAt: string;

  @ApiProperty({ example: '2026-08-10T10:00:00.000Z' })
  endAt: string;

  @ApiProperty({ example: true })
  available: boolean;
}

export class AvailabilityResponseDto {
  @ApiProperty()
  date: string;

  @ApiProperty()
  timezone: string;

  @ApiProperty({ type: [AvailabilitySlotDto] })
  slots: AvailabilitySlotDto[];
}