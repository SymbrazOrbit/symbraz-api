import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { VisibilityLevel } from '../../common/enums/visibility-level.enum';

export class UpdateVisibilitySettingsDto {
  @ApiProperty({ enum: VisibilityLevel, required: false })
  @IsOptional()
  @IsEnum(VisibilityLevel)
  profileVisibility?: VisibilityLevel;

  @ApiProperty({ enum: VisibilityLevel, required: false })
  @IsOptional()
  @IsEnum(VisibilityLevel)
  portfolioVisibility?: VisibilityLevel;

  @ApiProperty({ enum: VisibilityLevel, required: false })
  @IsOptional()
  @IsEnum(VisibilityLevel)
  contactInfoVisibility?: VisibilityLevel;

  @ApiProperty({ enum: VisibilityLevel, required: false })
  @IsOptional()
  @IsEnum(VisibilityLevel)
  calendarVisibility?: VisibilityLevel;

  @ApiProperty({ enum: VisibilityLevel, required: false })
  @IsOptional()
  @IsEnum(VisibilityLevel)
  reviewsVisibility?: VisibilityLevel;

  @ApiProperty({ enum: VisibilityLevel, required: false })
  @IsOptional()
  @IsEnum(VisibilityLevel)
  onlineStatusVisibility?: VisibilityLevel;
}
