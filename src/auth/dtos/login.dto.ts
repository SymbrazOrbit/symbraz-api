import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'ada.obi@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Str0ng!PassNow' })
  @IsString()
  password: string;
}
