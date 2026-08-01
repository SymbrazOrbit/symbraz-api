import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { IPricing } from '../interfaces/pricing.interface';

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

export class PricingDto implements IPricing {
  @ApiProperty({ enum: CurrencyCode })
  @IsEnum(CurrencyCode)
  currency: CurrencyCode;

  @ApiProperty({ required: false, example: '25.00' })
  @IsOptional()
  @IsString()
  @Matches(MONEY_PATTERN)
  hourlyRate?: string;

  @ApiProperty({ required: false, example: '400.00' })
  @IsOptional()
  @IsString()
  @Matches(MONEY_PATTERN)
  fixedPackageRate?: string;

  @ApiProperty({ required: false, example: '15.00' })
  @IsOptional()
  @IsString()
  @Matches(MONEY_PATTERN)
  groupRate?: string;

  @ApiProperty({ required: false, example: '150.00' })
  @IsOptional()
  @IsString()
  @Matches(MONEY_PATTERN)
  consultingRate?: string;
}
