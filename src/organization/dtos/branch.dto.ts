import { IsOptional, IsString } from 'class-validator';
import { IBranch } from '../interfaces/branch.interface';

export class BranchDto implements IBranch {
  @IsString()
  name: string;

  @IsString()
  country: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  address?: string;
}