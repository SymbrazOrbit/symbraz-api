import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateEducationDto {
  @ApiProperty({ example: 'B.Sc. Computer Science' })
  @IsString()
  degree: string;

  @ApiProperty({ example: 'University of Lagos' })
  @IsString()
  institution: string;

  @ApiProperty({ required: false, example: '2019-07-15' })
  @IsOptional()
  @IsDateString()
  graduationDate?: string;
}
