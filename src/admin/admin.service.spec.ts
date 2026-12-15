import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminAssignmentProvider } from './providers/admin-assignment.provider';
import { AuditLogProvider } from './providers/audit-log.provider';
import { DisputeProvider } from './providers/dispute.provider';
import { UserService } from '../user/user.service';
import { WalletService } from '../wallet/wallet.service';
import { BookingLifecycleProvider } from '../learning-marketplace/providers/booking-lifecycle.provider';
import { ContractProvider } from '../talent-marketplace/providers/contract.provider';
import { MilestoneProvider } from '../talent-marketplace/providers/milestone.provider';
import { CreateDisputeDto } from './dtos/create-dispute.dto';
import { DisputeRelatedEntityType } from './enums/dispute-related-entity-type.enum';
import { DisputeCategory } from './enums/dispute-category.enum';
import { DisputeResolution } from './enums/dispute-resolution.enum';
import { Dispute } from './entities/dispute.entity';
import { Booking } from '../learning-marketplace/entities/booking.entity';
import { BookingStatus } from '../learning-marketplace/enums/booking-status.enum';
import { Contract } from '../talent-marketplace/entities/contract.entity';
import { Milestone } from '../talent-marketplace/entities/milestone.entity';
import { MilestoneStatus } from '../talent-marketplace/enums/milestone-status.enum';
import { EscrowHold } from '../wallet/entities/escrow-hold.entity';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { TalentMarketplaceService } from '../talent-marketplace/talent-marketplace.service';

describe('AdminService dispute handling', () => {
  let service: AdminService;

  const auditLogProvider = {
    record: jest.fn<(entry: object) => Promise<unknown>>(),
  };
  const disputeProvider = {
    create: jest.fn<(data: Partial<Dispute>) => Promise<Dispute>>(),
    resolve:
      jest.fn<
        (
          id: string,
          resolution: DisputeResolution,
          notes: string,
        ) => Promise<Dispute>
      >(),
  };
  const bookingLifecycleProvider = {
    assertPartyToBooking:
      jest.fn<(id: string, userId: string) => Promise<Booking>>(),
    resolveDispute:
      jest.fn<
        (
          id: string,
          targetStatus: BookingStatus,
          notes?: string,
        ) => Promise<Booking>
      >(),
  };
  const contractProvider = {
    assertPartyToContract:
      jest.fn<(id: string, userId: string) => Promise<Contract>>(),
  };
  const milestoneProvider = {
    assertBelongsToContract:
      jest.fn<(id: string, contractId: string) => Promise<Milestone>>(),
    resolveDispute:
      jest.fn<
        (id: string, targetStatus: MilestoneStatus) => Promise<Milestone>
      >(),
  };
  const walletService = {
    getEscrowHold: jest.fn<(id: string) => Promise<EscrowHold>>(),
    getWalletOwnerId: jest.fn<(id: string) => Promise<string>>(),
    releaseEscrow:
      jest.fn<
        (id: string, trigger: EscrowReleaseTrigger) => Promise<EscrowHold>
      >(),
    refundEscrow:
      jest.fn<(id: string, reason?: string) => Promise<EscrowHold>>(),
  };
  const tutorProfileService = {
    assertKycVerified: jest.fn<(userId: string, message?: string) => Promise<unknown>>(),
  };
  const talentMarketplaceService = {
    resolveMilestoneDispute: jest.fn<(id: string, status: MilestoneStatus) => Promise<Milestone>>(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    disputeProvider.create.mockResolvedValue({
      id: 'dispute-1',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: AdminAssignmentProvider, useValue: {} },
        { provide: AuditLogProvider, useValue: auditLogProvider },
        { provide: DisputeProvider, useValue: disputeProvider },
        { provide: UserService, useValue: {} },
        { provide: WalletService, useValue: walletService },
        {
          provide: BookingLifecycleProvider,
          useValue: bookingLifecycleProvider,
        },
        { provide: ContractProvider, useValue: contractProvider },
        { provide: MilestoneProvider, useValue: milestoneProvider },
        { provide: TalentMarketplaceService, useValue: talentMarketplaceService },
        { provide: TutorProfileService, useValue: tutorProfileService },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
  });

  function bookingDto(
    overrides: Partial<CreateDisputeDto> = {},
  ): CreateDisputeDto {
    return {
      category: DisputeCategory.SESSION,
      relatedEntityType: DisputeRelatedEntityType.BOOKING,
      relatedEntityId: 'booking-1',
      evidence: 'Session was not delivered as scheduled.',
      ...overrides,
    };
  }

  function contractDto(
    overrides: Partial<CreateDisputeDto> = {},
  ): CreateDisputeDto {
    return {
      category: DisputeCategory.CONTRACT,
      relatedEntityType: DisputeRelatedEntityType.CONTRACT,
      relatedEntityId: 'contract-1',
      evidence: 'Deliverables were not completed as agreed.',
      ...overrides,
    };
  }

  describe('booking disputes', () => {
    it('succeeds when the caller is the learner on the booking', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
        escrowHoldId: 'hold-1',
      });

      const dto = bookingDto({ escrowHoldId: 'hold-1' });
      const result = await service.createDispute('learner-1', dto);

      expect(
        bookingLifecycleProvider.assertPartyToBooking,
      ).toHaveBeenCalledWith('booking-1', 'learner-1');
      expect(disputeProvider.create).toHaveBeenCalledWith({
        raisedByUserId: 'learner-1',
        ...dto,
      });
      expect(result.id).toBe('dispute-1');
    });

    it('succeeds when the caller is the tutor on the booking', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
      });

      await expect(
        service.createDispute('tutor-1', bookingDto()),
      ).resolves.toBeDefined();
    });

    it('returns 403 when the caller is not a party to the booking', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockRejectedValue(
        new ForbiddenException('You are not party to this booking'),
      );

      await expect(
        service.createDispute('unrelated-user', bookingDto()),
      ).rejects.toThrow(ForbiddenException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('returns 404 when the booking does not exist', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockRejectedValue(
        new NotFoundException('Booking not found'),
      );

      await expect(
        service.createDispute('learner-1', bookingDto()),
      ).rejects.toThrow(NotFoundException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('rejects an escrow hold that belongs to a different booking', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
        escrowHoldId: 'hold-1',
      });

      await expect(
        service.createDispute(
          'learner-1',
          bookingDto({ escrowHoldId: 'hold-other' }),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });
  });

  describe('contract disputes', () => {
    it('succeeds when the caller is the employer on the contract', async () => {
      contractProvider.assertPartyToContract.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });

      const dto = contractDto();
      const result = await service.createDispute('employer-1', dto);

      expect(contractProvider.assertPartyToContract).toHaveBeenCalledWith(
        'contract-1',
        'employer-1',
      );
      expect(disputeProvider.create).toHaveBeenCalledWith({
        raisedByUserId: 'employer-1',
        ...dto,
      });
      expect(result.id).toBe('dispute-1');
    });

    it('succeeds when the caller is the expert on the contract', async () => {
      contractProvider.assertPartyToContract.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });

      await expect(
        service.createDispute('expert-1', contractDto()),
      ).resolves.toBeDefined();
    });

    it('returns 403 when the caller is not a party to the contract', async () => {
      contractProvider.assertPartyToContract.mockRejectedValue(
        new ForbiddenException('You are not party to this contract'),
      );

      await expect(
        service.createDispute('unrelated-user', contractDto()),
      ).rejects.toThrow(ForbiddenException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('returns 404 when the contract does not exist', async () => {
      contractProvider.assertPartyToContract.mockRejectedValue(
        new NotFoundException('Contract not found'),
      );

      await expect(
        service.createDispute('employer-1', contractDto()),
      ).rejects.toThrow(NotFoundException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('accepts an escrow hold linked to a milestone of the contract', async () => {
      contractProvider.assertPartyToContract.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-1',
      });
      milestoneProvider.assertBelongsToContract.mockResolvedValue({
        id: 'milestone-1',
        contractId: 'contract-1',
      });

      await expect(
        service.createDispute(
          'employer-1',
          contractDto({ escrowHoldId: 'hold-1' }),
        ),
      ).resolves.toBeDefined();
      expect(milestoneProvider.assertBelongsToContract).toHaveBeenCalledWith(
        'milestone-1',
        'contract-1',
      );
    });

    it('rejects an escrow hold linked to a milestone of a different contract', async () => {
      contractProvider.assertPartyToContract.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-other',
      });
      milestoneProvider.assertBelongsToContract.mockRejectedValue(
        new BadRequestException(
          'Milestone does not belong to the referenced contract',
        ),
      );

      await expect(
        service.createDispute(
          'employer-1',
          contractDto({ escrowHoldId: 'hold-1' }),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('rejects an escrow hold that is not milestone-linked', async () => {
      contractProvider.assertPartyToContract.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'booking',
        relatedEntityId: 'booking-1',
      });

      await expect(
        service.createDispute(
          'employer-1',
          contractDto({ escrowHoldId: 'hold-1' }),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(milestoneProvider.assertBelongsToContract).not.toHaveBeenCalled();
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });
  });

  describe('resolveDispute reconciliation', () => {
    function resolvedDispute(
      overrides: Partial<Dispute> = {},
    ): Partial<Dispute> {
      return {
        id: 'dispute-1',
        raisedByUserId: 'learner-1',
        category: DisputeCategory.SESSION,
        relatedEntityType: DisputeRelatedEntityType.BOOKING,
        relatedEntityId: 'booking-1',
        escrowHoldId: 'hold-1',
        evidence: 'Session was not delivered as scheduled.',
        ...overrides,
      };
    }

    beforeEach(() => {
      walletService.releaseEscrow.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-1',
      });
      walletService.refundEscrow.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-1',
      });
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        payeeWalletId: 'payee-wallet-1',
        relatedEntityType: 'booking',
        relatedEntityId: 'booking-1',
      });
      walletService.getWalletOwnerId.mockResolvedValue('tutor-1');
      tutorProfileService.assertKycVerified.mockResolvedValue(undefined);
      talentMarketplaceService.resolveMilestoneDispute.mockResolvedValue({
        id: 'milestone-1',
      });
    });

    it('releases escrow and completes the booking when resolved to the payee', async () => {
      disputeProvider.resolve.mockResolvedValue(resolvedDispute());

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.RELEASE_TO_PAYEE,
        'Work was delivered',
        'admin-1',
      );

      expect(disputeProvider.resolve).toHaveBeenCalledWith(
        'dispute-1',
        DisputeResolution.RELEASE_TO_PAYEE,
        'Work was delivered',
      );
      expect(walletService.releaseEscrow).toHaveBeenCalledWith(
        'hold-1',
        EscrowReleaseTrigger.ADMIN_RESOLUTION,
      );
      expect(walletService.refundEscrow).not.toHaveBeenCalled();
      expect(bookingLifecycleProvider.resolveDispute).toHaveBeenCalledWith(
        'booking-1',
        BookingStatus.COMPLETED,
        'Work was delivered',
      );
    });

    it('refunds escrow and cancels the booking when resolved to the payer', async () => {
      disputeProvider.resolve.mockResolvedValue(resolvedDispute());

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.REFUND_TO_PAYER,
        'Session was not delivered',
        'admin-1',
      );

      expect(walletService.refundEscrow).toHaveBeenCalledWith(
        'hold-1',
        'Session was not delivered',
      );
      expect(walletService.releaseEscrow).not.toHaveBeenCalled();
      expect(bookingLifecycleProvider.resolveDispute).toHaveBeenCalledWith(
        'booking-1',
        BookingStatus.CANCELLED,
        'Session was not delivered',
      );
    });

    it('still reconciles the booking when no escrow hold is attached', async () => {
      disputeProvider.resolve.mockResolvedValue(
        resolvedDispute({ escrowHoldId: null }),
      );

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.RELEASE_TO_PAYEE,
        'Work was delivered',
        'admin-1',
      );

      expect(walletService.releaseEscrow).not.toHaveBeenCalled();
      expect(walletService.refundEscrow).not.toHaveBeenCalled();
      expect(bookingLifecycleProvider.resolveDispute).toHaveBeenCalledWith(
        'booking-1',
        BookingStatus.COMPLETED,
        'Work was delivered',
      );
    });

    it('releases escrow and pays the linked milestone for a contract dispute', async () => {
      disputeProvider.resolve.mockResolvedValue(
        resolvedDispute({
          category: DisputeCategory.CONTRACT,
          relatedEntityType: DisputeRelatedEntityType.CONTRACT,
          relatedEntityId: 'contract-1',
        }),
      );
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-1',
      });

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.RELEASE_TO_PAYEE,
        'Deliverables accepted',
        'admin-1',
      );

      expect(walletService.releaseEscrow).toHaveBeenCalledWith(
        'hold-1',
        EscrowReleaseTrigger.ADMIN_RESOLUTION,
      );
      expect(walletService.getEscrowHold).toHaveBeenCalledWith('hold-1');
      expect(milestoneProvider.resolveDispute).toHaveBeenCalledWith(
        'milestone-1',
        MilestoneStatus.PAID,
      );
      expect(bookingLifecycleProvider.resolveDispute).not.toHaveBeenCalled();
    });

    it('refunds escrow and cancels the linked milestone for a contract dispute', async () => {
      disputeProvider.resolve.mockResolvedValue(
        resolvedDispute({
          category: DisputeCategory.CONTRACT,
          relatedEntityType: DisputeRelatedEntityType.CONTRACT,
          relatedEntityId: 'contract-1',
        }),
      );
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-1',
      });

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.REFUND_TO_PAYER,
        'Deliverables rejected',
        'admin-1',
      );

      expect(walletService.refundEscrow).toHaveBeenCalledWith(
        'hold-1',
        'Deliverables rejected',
      );
      expect(milestoneProvider.resolveDispute).toHaveBeenCalledWith(
        'milestone-1',
        MilestoneStatus.CANCELLED,
      );
    });

    it('skips milestone reconciliation when a contract dispute has no escrow', async () => {
      disputeProvider.resolve.mockResolvedValue(
        resolvedDispute({
          category: DisputeCategory.CONTRACT,
          relatedEntityType: DisputeRelatedEntityType.CONTRACT,
          relatedEntityId: 'contract-1',
          escrowHoldId: null,
        }),
      );

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.REFUND_TO_PAYER,
        'Deliverables rejected',
        'admin-1',
      );

      expect(walletService.getEscrowHold).not.toHaveBeenCalled();
      expect(milestoneProvider.resolveDispute).not.toHaveBeenCalled();
    });

    it('rejects an escrow hold that is not linked to a milestone', async () => {
      disputeProvider.resolve.mockResolvedValue(
        resolvedDispute({
          category: DisputeCategory.CONTRACT,
          relatedEntityType: DisputeRelatedEntityType.CONTRACT,
          relatedEntityId: 'contract-1',
        }),
      );
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'booking',
        relatedEntityId: 'booking-1',
      });

      await expect(
        service.resolveDispute(
          'dispute-1',
          DisputeResolution.RELEASE_TO_PAYEE,
          'Deliverables accepted',
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(milestoneProvider.resolveDispute).not.toHaveBeenCalled();
    });

    it('propagates when the dispute is already resolved', async () => {
      disputeProvider.resolve.mockRejectedValue(
        new BadRequestException('Dispute already resolved'),
      );

      await expect(
        service.resolveDispute(
          'dispute-1',
          DisputeResolution.RELEASE_TO_PAYEE,
          'Work was delivered',
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(walletService.releaseEscrow).not.toHaveBeenCalled();
      expect(bookingLifecycleProvider.resolveDispute).not.toHaveBeenCalled();
    });

    it('records the resolution in the audit trail', async () => {
      disputeProvider.resolve.mockResolvedValue(resolvedDispute());

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.RELEASE_TO_PAYEE,
        'Work was delivered',
        'admin-1',
      );

      expect(auditLogProvider.record).toHaveBeenCalledWith({
        actorUserId: 'admin-1',
        action: 'dispute_resolved',
        targetType: 'dispute',
        targetId: 'dispute-1',
        after: {
          resolution: DisputeResolution.RELEASE_TO_PAYEE,
          notes: 'Work was delivered',
        },
      });
    });
  });
});
