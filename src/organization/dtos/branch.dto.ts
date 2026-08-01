import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { IBranch } from '../interfaces/branch.interface';

export class BranchDto implements IBranch {
  @ApiProperty({ example: 'Lagos Office' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'Nigeria' })
  @IsString()
  country: string;

  @ApiProperty({ example: 'Lagos', required: false })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiProperty({ example: 'Lagos', required: false })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ example: '4 Marina Road', required: false })
  @IsOptional()
  @IsString()
  address?: string;
}
