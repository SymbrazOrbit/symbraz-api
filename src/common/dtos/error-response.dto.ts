import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    example: 'Validation failed',
    description:
      'A single message string, or an array of validation error messages',
  })
  message: string | string[];

  @ApiProperty({ example: 'Bad Request' })
  error: string;
}
