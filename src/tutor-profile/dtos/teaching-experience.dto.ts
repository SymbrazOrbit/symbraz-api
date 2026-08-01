import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsInt, IsString, Min } from 'class-validator';
import { DeliveryMode } from '../enums/delivery-mode.enum';
import { ITeachingExperience } from '../interfaces/teaching-experience.interface';

export class TeachingExperienceDto implements ITeachingExperience {
  @ApiProperty({ type: [String], example: ['Algebra', 'Calculus'] })
  @IsArray()
  @IsString({ each: true })
  subjects: string[];

  @ApiProperty({ enum: DeliveryMode, isArray: true })
  @IsArray()
  @IsEnum(DeliveryMode, { each: true })
  deliveryModes: DeliveryMode[];

  @ApiProperty({ example: 250 })
  @IsInt()
  @Min(0)
  learnerCount: number;

  @ApiProperty({
    type: [String],
    required: false,
    example: ['Helped 40 students pass WAEC Maths'],
  })
  @IsArray()
  @IsString({ each: true })
  successStories: string[];
}
