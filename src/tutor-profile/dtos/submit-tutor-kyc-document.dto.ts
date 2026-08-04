import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUrl } from 'class-validator';
import { TutorKycDocumentType } from '../enums/tutor-kyc-document-type.enum';

export class SubmitTutorKycDocumentDto {
  @ApiProperty({
    enum: TutorKycDocumentType,
    description:
      'Type of identity or compliance document being submitted. A tutor is only ' +
      'KYC verified once every required type has a VERIFIED review.',
    example: TutorKycDocumentType.GOVERNMENT_ID,
  })
  @IsEnum(TutorKycDocumentType)
  documentType: TutorKycDocumentType;

  @ApiProperty({
    description:
      'URL of the uploaded document. Uploads must be stored in a private, ' +
      'access-controlled location so the document is never exposed through a public URL.',
    example: 'https://files.symbraz.com/kyc/gov-id-9f2c.pdf',
  })
  @IsUrl()
  documentUrl: string;
}
