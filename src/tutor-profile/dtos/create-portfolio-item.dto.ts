import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUrl } from 'class-validator';
import { PortfolioItemType } from '../enums/portfolio-item-type.enum';

export class CreatePortfolioItemDto {
  @ApiProperty({ enum: PortfolioItemType })
  @IsEnum(PortfolioItemType)
  type: PortfolioItemType;

  @ApiProperty({ example: 'Hospital Management System (Django + React)' })
  @IsString()
  title: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty()
  @IsUrl()
  url: string;
}
