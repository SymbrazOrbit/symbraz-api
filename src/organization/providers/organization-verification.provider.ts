import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrganizationVerification } from '../entities/organization-verification.entity';
import { OrganizationVerificationStatus } from '../enums/organization-verification-status.enum';
import { OrganizationDocumentType } from '../enums/organization-document-type.enum';
import { SubmitVerificationDocumentDto } from '../dtos/submit-verification-document.dto';
import { ReviewVerificationDto } from '../dtos/review-verification.dto';

const REQUIRED_DOCUMENT_TYPES: OrganizationDocumentType[] = [
  OrganizationDocumentType.BUSINESS_REGISTRATION,
  OrganizationDocumentType.TAX_REGISTRATION,
  OrganizationDocumentType.AUTHORIZED_REP_ID,
  OrganizationDocumentType.BUSINESS_ADDRESS_PROOF,
];

@Injectable()
export class OrganizationVerificationProvider {
  constructor(
    @InjectRepository(OrganizationVerification)
    private readonly verificationRepository: Repository<OrganizationVerification>,
  ) {}

  async submit(
    organizationId: string,
    dto: SubmitVerificationDocumentDto,
  ): Promise<OrganizationVerification> {
    const verification = this.verificationRepository.create({
      organizationId,
      documentType: dto.documentType,
      documentUrl: dto.documentUrl,
      status: OrganizationVerificationStatus.PENDING,
      submittedAt: new Date(),
    });

    return this.verificationRepository.save(verification);
  }

  async review(
    verificationId: string,
    reviewerId: string,
    dto: ReviewVerificationDto,
  ): Promise<OrganizationVerification> {
    if (
      dto.status !== OrganizationVerificationStatus.VERIFIED &&
      dto.status !== OrganizationVerificationStatus.REJECTED
    ) {
      throw new BadRequestException(
        'Review status must be either verified or rejected',
      );
    }

    const verification = await this.findById(verificationId);

    verification.status = dto.status;
    verification.reviewedBy = reviewerId;
    verification.reviewedAt = new Date();

    if (dto.status === OrganizationVerificationStatus.REJECTED) {
      verification.rejectionReason = dto.rejectionReason ?? 'Not specified';
    }

    return this.verificationRepository.save(verification);
  }

  async listByOrganization(
    organizationId: string,
  ): Promise<OrganizationVerification[]> {
    return this.verificationRepository.find({ where: { organizationId } });
  }

  async findById(verificationId: string): Promise<OrganizationVerification> {
    const verification = await this.verificationRepository.findOne({
      where: { id: verificationId },
    });

    if (!verification) {
      throw new NotFoundException('Verification document not found');
    }

    return verification;
  }

  async areAllRequiredDocumentsVerified(
    organizationId: string,
  ): Promise<boolean> {
    const verifications = await this.listByOrganization(organizationId);

    return REQUIRED_DOCUMENT_TYPES.every((type) => {
      const latestForType = verifications
        .filter((verification) => verification.documentType === type)
        .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())[0];

      return latestForType?.status === OrganizationVerificationStatus.VERIFIED;
    });
  }
}
