import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpdateLearnerProfileDto {
  @ApiProperty({
    type: [String],
    required: false,
    example: ['Data Science', 'Public Speaking'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  learningInterests?: string[];

  @ApiProperty({
    required: false,
    example: 'Become job-ready as a backend developer within 6 months',
  })
  @IsOptional()
  @IsString()
  learningGoals?: string;
}
