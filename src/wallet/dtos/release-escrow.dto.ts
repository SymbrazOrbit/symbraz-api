import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { EscrowReleaseTrigger } from '../enums/escrow-release-trigger.enum';

export class ReleaseEscrowDto {
  @ApiProperty({ enum: EscrowReleaseTrigger })
  @IsEnum(EscrowReleaseTrigger)
  trigger: EscrowReleaseTrigger;
}
