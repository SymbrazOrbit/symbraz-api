import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsInt, IsString, Min } from 'class-validator';
import { IConsultingExperience } from '../interfaces/consulting-experience.interface';

export class ConsultingExperienceDto implements IConsultingExperience {
  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(0)
  projectsCompleted: number;

  @ApiProperty({ type: [String], example: ['Fintech', 'Healthcare'] })
  @IsArray()
  @IsString({ each: true })
  industries: string[];

  @ApiProperty({
    type: [String],
    example: ['Reduced churn by 15% for a fintech client'],
  })
  @IsArray()
  @IsString({ each: true })
  outcomes: string[];
}
