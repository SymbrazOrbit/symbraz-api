import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { TutorKycStatus } from '../enums/tutor-kyc-status.enum';

export class ReviewTutorKycDto {
  @ApiProperty({
    enum: TutorKycStatus,
    description:
      'Decision for a submitted KYC document. Only "verified" or "rejected" ' +
      'are accepted, any other value returns 400. A rejection requires a reason.',
  })
  @IsEnum(TutorKycStatus)
  status: TutorKycStatus;

  @ApiProperty({
    required: false,
    description:
      'Why the document was rejected. Recorded on the submission and exposed ' +
      'to the tutor so they can resubmit a corrected document.',
    example: 'Government ID image is not legible',
  })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
