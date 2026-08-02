import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class DisputeBookingDto {
  @ApiProperty() 
  @IsString() 
  reason: string;
}
