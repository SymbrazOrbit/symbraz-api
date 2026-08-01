import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString } from 'class-validator';

export class ConfirmDepositDto {
  @ApiProperty({
    description: 'true if the gateway confirmed payment, false if it failed',
  })
  @IsBoolean()
  succeeded: boolean;

  @ApiProperty({ example: 'ref_abc123' })
  @IsString()
  gatewayReference: string;
}
