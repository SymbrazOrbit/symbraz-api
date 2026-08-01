import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class ConfirmWithdrawalDto {
  @ApiProperty()
  @IsBoolean()
  succeeded: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  gatewayReference?: string;
}
