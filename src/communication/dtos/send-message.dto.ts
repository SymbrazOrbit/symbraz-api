import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, MaxLength } from 'class-validator';

export class SendMessageDto {
  @ApiProperty() 
  @IsUUID() 
  conversationId: string;

  @ApiProperty() 
  @IsString() 
  @MaxLength(5000) 
  content: string;
}