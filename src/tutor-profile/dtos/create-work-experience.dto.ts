import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateWorkExperienceDto {
  @ApiProperty({ example: 'Flutterwave' })
  @IsString()
  employer: string;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  @IsString()
  role: string;

  @ApiProperty({ example: '2021-03-01' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ required: false, example: '2024-06-30' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  responsibilities?: string;
}
