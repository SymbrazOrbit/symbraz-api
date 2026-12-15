import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { MAX_MESSAGE_LENGTH } from '../constants/message.constants';

function trimContent(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

export class SendMessageDto {
  @ApiProperty()
  @IsUUID()
  conversationId: string;

  @ApiProperty({ maxLength: MAX_MESSAGE_LENGTH })
  @Transform(({ value }: { value: unknown }) => trimContent(value))
  @IsString()
  @IsNotEmpty({ message: 'Message content cannot be empty' })
  @MaxLength(MAX_MESSAGE_LENGTH)
  content: string;
}
