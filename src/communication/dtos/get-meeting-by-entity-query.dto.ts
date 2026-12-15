import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

export const MEETING_RELATED_ENTITY_TYPES = ['booking', 'contract'] as const;

export type MeetingRelatedEntityType =
  (typeof MEETING_RELATED_ENTITY_TYPES)[number];

export class GetMeetingByEntityQueryDto {
  @ApiProperty({ enum: MEETING_RELATED_ENTITY_TYPES, example: 'booking' })
  @IsIn(MEETING_RELATED_ENTITY_TYPES)
  type: MeetingRelatedEntityType;

  @ApiProperty({
    description: 'ID of the booking or contract linked to the meeting',
    format: 'uuid',
  })
  @IsUUID()
  id: string;
}
