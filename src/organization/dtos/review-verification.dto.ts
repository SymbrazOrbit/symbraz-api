import { IsEnum, IsOptional, IsString } from 'class-validator';
import { OrganizationVerificationStatus } from '../enums/organization-verification-status.enum';

export class ReviewVerificationDto {
  @IsEnum(OrganizationVerificationStatus)
  status: OrganizationVerificationStatus;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}