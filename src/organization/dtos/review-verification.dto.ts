import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { OrganizationVerificationStatus } from '../enums/organization-verification-status.enum';

export class ReviewVerificationDto {
  @ApiProperty({
    enum: OrganizationVerificationStatus,
    description:
      'Only "verified" or "rejected" are accepted, other values return 400',
  })
  @IsEnum(OrganizationVerificationStatus)
  status: OrganizationVerificationStatus;

  @ApiProperty({ required: false, example: 'Document image is not legible' })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
