import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { CurrencyCode } from '../enums/currency-code.enum';

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

export class CreateEscrowHoldDto {
  @ApiProperty({
    description: 'User UUID whose wallet receives funds on release',
  })
  @IsUUID()
  payeeUserId: string;

  @ApiProperty({ enum: CurrencyCode })
  @IsEnum(CurrencyCode)
  currency: CurrencyCode;

  @ApiProperty({ example: '100.00' })
  @IsString()
  @Matches(MONEY_PATTERN, {
    message: 'amount must be a positive decimal with up to 2 decimal places',
  })
  amount: string;

  @ApiProperty({ example: 10, description: 'Commission percent, 0 to 100' })
  @IsNumber()
  @Min(0)
  @Max(100)
  commissionPercent: number;

  @ApiProperty({
    example: 'booking',
    description: 'Not FK-enforced yet, see README',
  })
  @IsString()
  relatedEntityType: string;

  @ApiProperty({ description: 'UUID of the booking/project this hold is for' })
  @IsUUID()
  relatedEntityId: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  autoReleaseAt?: string;
}
