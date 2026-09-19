import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{12,}$/;

export class RegisterDto {
  @ApiProperty({ example: 'Ada' })
  @IsString()
  @MaxLength(60)
  firstName: string;

  @ApiProperty({ example: 'Obi' })
  @IsString()
  @MaxLength(60)
  lastName: string;

  @ApiProperty({
    example: 'Ada Obi',
    description: 'Shown publicly instead of first/last name',
  })
  @IsString()
  @MaxLength(60)
  displayName: string;

  @ApiProperty({ example: 'ada.obi@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({
    example: '+2348012345678',
    description: 'E.164 format preferred',
  })
  @IsString()
  @IsOptional()
  phone: string;

  @ApiProperty({
    example: 'Str0ng!PassNow',
    description:
      'Minimum 12 characters, must include upper case, lower case, a number, and a special character',
  })
  @IsString()
  @Matches(PASSWORD_POLICY, {
    message:
      'Password must be at least 12 characters and include upper case, lower case, a number, and a special character',
  })
  password: string;

  @ApiProperty({ example: 'Nigeria', required: false })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiProperty({ example: 'FCT', required: false })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiProperty({ example: 'Abuja', required: false })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ example: 'Africa/Lagos', required: false })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiProperty({ example: 'en', required: false })
  @IsOptional()
  @IsString()
  preferredLanguage?: string;
}
