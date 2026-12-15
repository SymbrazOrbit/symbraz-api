import { ApiProperty } from '@nestjs/swagger';

export class MarkConversationReadResponseDto {
  @ApiProperty({ example: true })
  read: boolean;
}
