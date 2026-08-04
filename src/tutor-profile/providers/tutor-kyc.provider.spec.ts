import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TutorKycProvider } from './tutor-kyc.provider';
import { TutorKyc } from '../entities/tutor-kyc.entity';
import { TutorKycStatus } from '../enums/tutor-kyc-status.enum';
import { TutorKycDocumentType } from '../enums/tutor-kyc-document-type.enum';

describe('TutorKycProvider', () => {
  let provider: TutorKycProvider;

  const repo = {
    create: jest.fn<(data: object) => TutorKyc>(),
    save: jest.fn<(kyc: TutorKyc) => Promise<TutorKyc>>(),
    find: jest.fn<(options: object) => Promise<TutorKyc[]>>(),
    findOne: jest.fn<(options: object) => Promise<TutorKyc | null>>(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TutorKycProvider,
        { provide: getRepositoryToken(TutorKyc), useValue: repo },
      ],
    }).compile();

    provider = module.get(TutorKycProvider);
  });

  function document(overrides: Partial<TutorKyc> = {}): TutorKyc {
    return {
      id: 'kyc-1',
      tutorProfileId: 'profile-1',
      documentType: TutorKycDocumentType.GOVERNMENT_ID,
      documentUrl: 'https://files.symbraz.com/kyc/id.pdf',
      status: TutorKycStatus.PENDING,
      submittedAt: new Date('2026-08-01T00:00:00.000Z'),
      ...overrides,
    } as TutorKyc;
  }

  describe('submit', () => {
    it('creates a PENDING submission with a submitted timestamp', async () => {
      repo.create.mockImplementation((data: object) => data as TutorKyc);
      repo.save.mockImplementation((kyc: TutorKyc) => Promise.resolve(kyc));

      const result = await provider.submit('profile-1', {
        documentType: TutorKycDocumentType.GOVERNMENT_ID,
        documentUrl: 'https://files.symbraz.com/kyc/id.pdf',
      });

      expect(result.tutorProfileId).toBe('profile-1');
      expect(result.status).toBe(TutorKycStatus.PENDING);
      expect(result.submittedAt).toBeInstanceOf(Date);
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          tutorProfileId: 'profile-1',
          documentType: TutorKycDocumentType.GOVERNMENT_ID,
          status: TutorKycStatus.PENDING,
        }),
      );
      expect(repo.save).toHaveBeenCalled();
    });
  });

  describe('review', () => {
    it('marks a document VERIFIED and records the reviewer', async () => {
      const current = document();
      repo.findOne.mockResolvedValue(current);
      repo.save.mockImplementation((kyc: TutorKyc) => Promise.resolve(kyc));

      const result = await provider.review('kyc-1', 'admin-1', {
        status: TutorKycStatus.VERIFIED,
      });

      expect(result.status).toBe(TutorKycStatus.VERIFIED);
      expect(result.reviewedBy).toBe('admin-1');
      expect(result.reviewedAt).toBeInstanceOf(Date);
    });

    it('marks a document REJECTED and records the rejection reason', async () => {
      const current = document();
      repo.findOne.mockResolvedValue(current);
      repo.save.mockImplementation((kyc: TutorKyc) => Promise.resolve(kyc));

      const result = await provider.review('kyc-1', 'admin-1', {
        status: TutorKycStatus.REJECTED,
        rejectionReason: 'Document image is not legible',
      });

      expect(result.status).toBe(TutorKycStatus.REJECTED);
      expect(result.rejectionReason).toBe('Document image is not legible');
    });

    it('defaults the rejection reason when none is provided', async () => {
      const current = document();
      repo.findOne.mockResolvedValue(current);
      repo.save.mockImplementation((kyc: TutorKyc) => Promise.resolve(kyc));

      const result = await provider.review('kyc-1', 'admin-1', {
        status: TutorKycStatus.REJECTED,
      });

      expect(result.rejectionReason).toBe('Not specified');
    });

    it('rejects a review status that is not verified or rejected', async () => {
      repo.findOne.mockResolvedValue(document());

      await expect(
        provider.review('kyc-1', 'admin-1', {
          status: TutorKycStatus.PENDING,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('listPending', () => {
    it('returns only PENDING documents for the review queue', async () => {
      const pending = document();
      repo.find.mockResolvedValue([pending]);

      const result = await provider.listPending();

      expect(result).toEqual([pending]);
      expect(repo.find).toHaveBeenCalledWith({
        where: { status: TutorKycStatus.PENDING },
      });
    });
  });

  describe('findById', () => {
    it('throws NotFoundException when the document does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(provider.findById('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('areAllRequiredDocumentsVerified', () => {
    function verifiedSet(): TutorKyc[] {
      return [
        document({
          documentType: TutorKycDocumentType.GOVERNMENT_ID,
          status: TutorKycStatus.VERIFIED,
        }),
        document({
          documentType: TutorKycDocumentType.SELFIE_LIVENESS,
          status: TutorKycStatus.VERIFIED,
        }),
        document({
          documentType: TutorKycDocumentType.PROOF_OF_ADDRESS,
          status: TutorKycStatus.VERIFIED,
        }),
        document({
          documentType: TutorKycDocumentType.TAX_INFO,
          status: TutorKycStatus.VERIFIED,
        }),
      ];
    }

    it('returns true when every required type has a VERIFIED submission', async () => {
      repo.find.mockResolvedValue(verifiedSet());

      await expect(
        provider.areAllRequiredDocumentsVerified('profile-1'),
      ).resolves.toBe(true);
    });

    it('returns false when a required type is still PENDING', async () => {
      repo.find.mockResolvedValue(
        verifiedSet().map((kyc) =>
          kyc.documentType === TutorKycDocumentType.TAX_INFO
            ? { ...kyc, status: TutorKycStatus.PENDING }
            : kyc,
        ),
      );

      await expect(
        provider.areAllRequiredDocumentsVerified('profile-1'),
      ).resolves.toBe(false);
    });

    it('returns false when a required type has no submission at all', async () => {
      repo.find.mockResolvedValue(
        verifiedSet().filter(
          (kyc) => kyc.documentType !== TutorKycDocumentType.PROOF_OF_ADDRESS,
        ),
      );

      await expect(
        provider.areAllRequiredDocumentsVerified('profile-1'),
      ).resolves.toBe(false);
    });

    it('uses the latest submission per type, ignoring superseded ones', async () => {
      const staleRejected = document({
        documentType: TutorKycDocumentType.GOVERNMENT_ID,
        status: TutorKycStatus.REJECTED,
        submittedAt: new Date('2026-07-01T00:00:00.000Z'),
      });
      const latestVerified = document({
        documentType: TutorKycDocumentType.GOVERNMENT_ID,
        status: TutorKycStatus.VERIFIED,
        submittedAt: new Date('2026-08-01T00:00:00.000Z'),
      });

      repo.find.mockResolvedValue([
        staleRejected,
        latestVerified,
        ...verifiedSet().filter(
          (kyc) => kyc.documentType !== TutorKycDocumentType.GOVERNMENT_ID,
        ),
      ]);

      await expect(
        provider.areAllRequiredDocumentsVerified('profile-1'),
      ).resolves.toBe(true);
    });
  });
});
