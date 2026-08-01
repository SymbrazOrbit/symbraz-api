import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { CurrencyCode } from '../enums/currency-code.enum';

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

export class TransferFundsDto {
  @ApiProperty({ description: 'Recipient user UUID, not wallet UUID' })
  @IsUUID()
  toUserId: string;

  @ApiProperty({ enum: CurrencyCode })
  @IsEnum(CurrencyCode)
  currency: CurrencyCode;

  @ApiProperty({ example: '100.00' })
  @IsString()
  @Matches(MONEY_PATTERN, {
    message: 'amount must be a positive decimal with up to 2 decimal places',
  })
  amount: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;
}
