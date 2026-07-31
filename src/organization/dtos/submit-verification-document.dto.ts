import { IsEnum, IsUrl } from 'class-validator';
import { OrganizationDocumentType } from '../enums/organization-document-type.enum';

export class SubmitVerificationDocumentDto {
  @IsEnum(OrganizationDocumentType)
  documentType: OrganizationDocumentType;

  @IsUrl()
  documentUrl: string;
}