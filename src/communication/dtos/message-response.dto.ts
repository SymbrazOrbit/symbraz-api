import { ApiProperty } from '@nestjs/swagger';
import { Message } from '../entities/message.entity';
import { MessageType } from '../enums/message-type.enum';

export class MessageResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  conversationId: string;

  @ApiProperty()
  senderId: string;

  @ApiProperty({ enum: MessageType })
  type: MessageType;

  @ApiProperty()
  content: string;

  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  editedAt: Date | null;

  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  deletedAt: Date | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;

  static fromEntity(message: Message): MessageResponseDto {
    const dto = new MessageResponseDto();
    dto.id = message.id;
    dto.conversationId = message.conversationId;
    dto.senderId = message.senderId;
    dto.type = message.type;
    dto.content = message.content;
    dto.editedAt = message.editedAt ?? null;
    dto.deletedAt = message.deletedAt ?? null;
    dto.createdAt = message.createdAt;
    dto.updatedAt = message.updatedAt;
    return dto;
  }
}
