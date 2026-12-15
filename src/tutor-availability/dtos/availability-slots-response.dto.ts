import { ApiProperty } from '@nestjs/swagger';

export class AvailabilitySlotDto {
  @ApiProperty({ example: '2026-08-10T08:00:00.000Z' })
  startAt: string;

  @ApiProperty({ example: '2026-08-10T09:00:00.000Z' })
  endAt: string;

  @ApiProperty({ example: true })
  available: boolean;
}

export class AvailabilitySlotsResponseDto {
  @ApiProperty({ example: '2026-08-10' })
  date: string;

  @ApiProperty({ example: 'Africa/Lagos' })
  timezone: string;

  @ApiProperty({ type: [AvailabilitySlotDto] })
  slots: AvailabilitySlotDto[];
}

export { AvailabilitySlotsResponseDto as AvailabilityResponseDto };
export { AvailabilitySlotDto as AvailabilitySlotResponseDto };
