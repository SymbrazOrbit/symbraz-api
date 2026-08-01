import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class DisputeEscrowDto {
  @ApiProperty()
  @IsString()
  reason: string;
}
