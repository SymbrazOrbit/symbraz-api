import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUrl } from 'class-validator';
import { OrganizationDocumentType } from '../enums/organization-document-type.enum';

export class SubmitVerificationDocumentDto {
  @ApiProperty({ enum: OrganizationDocumentType })
  @IsEnum(OrganizationDocumentType)
  documentType: OrganizationDocumentType;

  @ApiProperty({ example: 'https://files.example.com/docs/rc-123456.pdf' })
  @IsUrl()
  documentUrl: string;
}
