import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TutorKyc } from '../entities/tutor-kyc.entity';
import { TutorKycStatus } from '../enums/tutor-kyc-status.enum';
import { TutorKycDocumentType } from '../enums/tutor-kyc-document-type.enum';
import { SubmitTutorKycDocumentDto } from '../dtos/submit-tutor-kyc-document.dto';
import { ReviewTutorKycDto } from '../dtos/review-tutor-kyc.dto';

const REQUIRED_DOCUMENT_TYPES: TutorKycDocumentType[] = [
  TutorKycDocumentType.GOVERNMENT_ID,
  TutorKycDocumentType.SELFIE_LIVENESS,
  TutorKycDocumentType.PROOF_OF_ADDRESS,
  TutorKycDocumentType.TAX_INFO,
];

@Injectable()
export class TutorKycProvider {
  constructor(
    @InjectRepository(TutorKyc)
    private readonly kycRepository: Repository<TutorKyc>,
  ) {}

  async submit(
    tutorProfileId: string,
    dto: SubmitTutorKycDocumentDto,
  ): Promise<TutorKyc> {
    const kycDocument = this.kycRepository.create({
      tutorProfileId,
      documentType: dto.documentType,
      documentUrl: dto.documentUrl,
      status: TutorKycStatus.PENDING,
      submittedAt: new Date(),
    });

    return this.kycRepository.save(kycDocument);
  }

  async review(
    kycDocumentId: string,
    reviewerId: string,
    dto: ReviewTutorKycDto,
  ): Promise<TutorKyc> {
    if (
      dto.status !== TutorKycStatus.VERIFIED &&
      dto.status !== TutorKycStatus.REJECTED
    ) {
      throw new BadRequestException(
        'Review status must be either verified or rejected',
      );
    }

    const kycDocument = await this.findById(kycDocumentId);

    kycDocument.status = dto.status;
    kycDocument.reviewedBy = reviewerId;
    kycDocument.reviewedAt = new Date();

    if (dto.status === TutorKycStatus.REJECTED) {
      kycDocument.rejectionReason = dto.rejectionReason ?? 'Not specified';
    }

    return this.kycRepository.save(kycDocument);
  }

  async listByTutor(tutorProfileId: string): Promise<TutorKyc[]> {
    return this.kycRepository.find({ where: { tutorProfileId } });
  }

  async listPending(): Promise<TutorKyc[]> {
    return this.kycRepository.find({
      where: { status: TutorKycStatus.PENDING },
    });
  }

  async findById(kycDocumentId: string): Promise<TutorKyc> {
    const kycDocument = await this.kycRepository.findOne({
      where: { id: kycDocumentId },
    });

    if (!kycDocument) {
      throw new NotFoundException('KYC document not found');
    }

    return kycDocument;
  }

  async areAllRequiredDocumentsVerified(
    tutorProfileId: string,
  ): Promise<boolean> {
    const kycDocuments = await this.listByTutor(tutorProfileId);

    return REQUIRED_DOCUMENT_TYPES.every((type) => {
      const latestForType = kycDocuments
        .filter((kycDocument) => kycDocument.documentType === type)
        .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())[0];

      return latestForType?.status === TutorKycStatus.VERIFIED;
    });
  }
}
