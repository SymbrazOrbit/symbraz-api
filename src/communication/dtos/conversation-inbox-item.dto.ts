import { ApiProperty } from '@nestjs/swagger';
import { UserSummaryDto } from '../../common/dtos/user-summary.dto';
import { ConversationType } from '../enums/conversation-type.enum';
import { MessageResponseDto } from './message-response.dto';

export class ConversationInboxItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: ConversationType })
  type: ConversationType;

  @ApiProperty({ nullable: true, type: String })
  relatedEntityType: string | null;

  @ApiProperty({ nullable: true, type: String })
  relatedEntityId: string | null;

  @ApiProperty({ type: [UserSummaryDto] })
  participants: UserSummaryDto[];

  @ApiProperty({ type: MessageResponseDto, nullable: true })
  lastMessage: MessageResponseDto | null;

  @ApiProperty()
  unreadCount: number;

  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  lastReadAt: Date | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}
