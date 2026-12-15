import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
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
import { DisputeStatus } from './enums/dispute-status.enum';
import { Dispute } from './entities/dispute.entity';
import { Booking } from '../learning-marketplace/entities/booking.entity';
import { BookingStatus } from '../learning-marketplace/enums/booking-status.enum';
import { Contract } from '../talent-marketplace/entities/contract.entity';
import { Milestone } from '../talent-marketplace/entities/milestone.entity';
import { MilestoneStatus } from '../talent-marketplace/enums/milestone-status.enum';
import { EscrowHold } from '../wallet/entities/escrow-hold.entity';
import { EscrowStatus } from '../wallet/enums/escrow-status.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { TalentMarketplaceService } from '../talent-marketplace/talent-marketplace.service';

describe('AdminService dispute handling', () => {
  let service: AdminService;
  const transactionManager = {} as EntityManager;

  const auditLogProvider = {
    record: jest.fn<(entry: object) => Promise<unknown>>(),
  };
  const disputeProvider = {
    create:
      jest.fn<
        (data: Partial<Dispute>, manager?: EntityManager) => Promise<Dispute>
      >(),
    findById: jest.fn<(id: string) => Promise<Dispute>>(),
    resolve:
      jest.fn<
        (
          id: string,
          resolution: DisputeResolution,
          notes: string,
        ) => Promise<Dispute>
      >(),
    hasOpenDisputeForEntity:
      jest.fn<
        (relatedEntityId: string, relatedEntityType: string) => Promise<boolean>
      >(),
    listByRaisedByUserId:
      jest.fn<(raisedByUserId: string) => Promise<Dispute[]>>(),
  };
  const bookingLifecycleProvider = {
    assertPartyToBooking:
      jest.fn<(id: string, userId: string) => Promise<Booking>>(),
    dispute:
      jest.fn<
        (
          id: string,
          userId: string,
          manager?: EntityManager,
        ) => Promise<Booking>
      >(),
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
    disputeEscrow:
      jest.fn<
        (
          id: string,
          reason: string,
          manager?: EntityManager,
        ) => Promise<EscrowHold>
      >(),
  };
  const tutorProfileService = {
    assertKycVerified:
      jest.fn<(userId: string, message?: string) => Promise<unknown>>(),
  };
  const talentMarketplaceService = {
    resolveMilestoneDispute:
      jest.fn<(id: string, status: MilestoneStatus) => Promise<Milestone>>(),
    assertContractParty:
      jest.fn<(contractId: string, userId: string) => Promise<Contract>>(),
    assertMilestoneBelongsToContract:
      jest.fn<
        (milestoneId: string, contractId: string) => Promise<Milestone>
      >(),
    markContractDisputed:
      jest.fn<
        (
          contractId: string,
          milestoneId?: string,
          manager?: EntityManager,
        ) => Promise<void>
      >(),
  };
  const configService = {
    get: jest.fn<(key: string) => number | undefined>(() => 7),
  };
  const dataSource = {
    transaction: jest.fn(
      (callback: (manager: EntityManager) => Promise<unknown>) =>
        callback(transactionManager),
    ),
  } as unknown as DataSource;

  beforeEach(async () => {
    jest.clearAllMocks();

    disputeProvider.create.mockResolvedValue({
      id: 'dispute-1',
    });
    disputeProvider.hasOpenDisputeForEntity.mockResolvedValue(false);
    bookingLifecycleProvider.dispute.mockResolvedValue({
      id: 'booking-1',
      status: BookingStatus.DISPUTED,
    });
    walletService.getEscrowHold.mockResolvedValue({
      id: 'hold-1',
      status: EscrowStatus.HELD,
      relatedEntityType: 'booking',
      relatedEntityId: 'booking-1',
    });
    walletService.disputeEscrow.mockResolvedValue({
      id: 'hold-1',
      status: EscrowStatus.DISPUTED,
    });
    configService.get.mockReturnValue(7);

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
        {
          provide: TalentMarketplaceService,
          useValue: talentMarketplaceService,
        },
        { provide: TutorProfileService, useValue: tutorProfileService },
        { provide: DataSource, useValue: dataSource },
        { provide: ConfigService, useValue: configService },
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
        status: BookingStatus.CONFIRMED,
        escrowHoldId: 'hold-1',
      });

      const dto = bookingDto({ escrowHoldId: 'hold-1' });
      const result = await service.createDispute('learner-1', dto);

      expect(
        bookingLifecycleProvider.assertPartyToBooking,
      ).toHaveBeenCalledWith('booking-1', 'learner-1');
      expect(disputeProvider.create).toHaveBeenCalledWith(
        {
          raisedByUserId: 'learner-1',
          ...dto,
        },
        transactionManager,
      );
      expect(walletService.disputeEscrow).toHaveBeenCalledWith(
        'hold-1',
        dto.evidence,
        transactionManager,
      );
      expect(bookingLifecycleProvider.dispute).toHaveBeenCalledWith(
        'booking-1',
        'learner-1',
        transactionManager,
      );
      expect(result.id).toBe('dispute-1');
    });

    it('succeeds when the caller is the tutor on the booking', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
        status: BookingStatus.CONFIRMED,
      });

      await expect(
        service.createDispute('tutor-1', bookingDto()),
      ).resolves.toBeDefined();
    });

    it('returns 409 when a dispute is already open for the booking', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
        status: BookingStatus.DISPUTED,
        escrowHoldId: 'hold-1',
      });
      disputeProvider.hasOpenDisputeForEntity.mockResolvedValue(true);

      await expect(
        service.createDispute('learner-1', bookingDto()),
      ).rejects.toThrow(
        new ConflictException('A dispute is already open for this booking'),
      );
      expect(disputeProvider.create).not.toHaveBeenCalled();
      expect(walletService.disputeEscrow).not.toHaveBeenCalled();
    });

    it('rejects bookings that are not in a disputable status', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
        status: BookingStatus.PENDING_TUTOR_ACCEPTANCE,
      });

      await expect(
        service.createDispute('learner-1', bookingDto()),
      ).rejects.toThrow(BadRequestException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('accepts a completed booking disputed within the configured window', async () => {
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
        status: BookingStatus.COMPLETED,
        completedAt: new Date(),
        escrowHoldId: 'hold-1',
      });

      await expect(
        service.createDispute('learner-1', bookingDto()),
      ).resolves.toBeDefined();
    });

    it('rejects a completed booking disputed after the configured window', async () => {
      const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      bookingLifecycleProvider.assertPartyToBooking.mockResolvedValue({
        id: 'booking-1',
        learnerUserId: 'learner-1',
        tutorUserId: 'tutor-1',
        status: BookingStatus.COMPLETED,
        completedAt: eightDaysAgo,
        escrowHoldId: 'hold-1',
      });

      await expect(
        service.createDispute('learner-1', bookingDto()),
      ).rejects.toThrow(BadRequestException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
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
      talentMarketplaceService.assertContractParty.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });

      const dto = contractDto();
      const result = await service.createDispute('employer-1', dto);

      expect(talentMarketplaceService.assertContractParty).toHaveBeenCalledWith(
        'contract-1',
        'employer-1',
      );
      expect(disputeProvider.create).toHaveBeenCalledWith(
        {
          raisedByUserId: 'employer-1',
          ...dto,
        },
        transactionManager,
      );
      expect(
        talentMarketplaceService.markContractDisputed,
      ).toHaveBeenCalledWith('contract-1', undefined, transactionManager);
      expect(result.id).toBe('dispute-1');
    });

    it('succeeds when the caller is the expert on the contract', async () => {
      talentMarketplaceService.assertContractParty.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });

      await expect(
        service.createDispute('expert-1', contractDto()),
      ).resolves.toBeDefined();
    });

    it('returns 403 when the caller is not a party to the contract', async () => {
      talentMarketplaceService.assertContractParty.mockRejectedValue(
        new ForbiddenException('You are not party to this contract'),
      );

      await expect(
        service.createDispute('unrelated-user', contractDto()),
      ).rejects.toThrow(ForbiddenException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('returns 404 when the contract does not exist', async () => {
      talentMarketplaceService.assertContractParty.mockRejectedValue(
        new NotFoundException('Contract not found'),
      );

      await expect(
        service.createDispute('employer-1', contractDto()),
      ).rejects.toThrow(NotFoundException);
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });

    it('accepts an escrow hold linked to a milestone of the contract', async () => {
      talentMarketplaceService.assertContractParty.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-1',
      });
      talentMarketplaceService.assertMilestoneBelongsToContract.mockResolvedValue(
        {
          id: 'milestone-1',
          contractId: 'contract-1',
        },
      );

      await expect(
        service.createDispute(
          'employer-1',
          contractDto({ escrowHoldId: 'hold-1' }),
        ),
      ).resolves.toBeDefined();
      expect(
        talentMarketplaceService.assertMilestoneBelongsToContract,
      ).toHaveBeenCalledWith('milestone-1', 'contract-1');
      expect(walletService.disputeEscrow).toHaveBeenCalledWith(
        'hold-1',
        'Deliverables were not completed as agreed.',
        transactionManager,
      );
      expect(
        talentMarketplaceService.markContractDisputed,
      ).toHaveBeenCalledWith('contract-1', 'milestone-1', transactionManager);
    });

    it('rejects an escrow hold linked to a milestone of a different contract', async () => {
      talentMarketplaceService.assertContractParty.mockResolvedValue({
        id: 'contract-1',
        employerUserId: 'employer-1',
        expertUserId: 'expert-1',
      });
      walletService.getEscrowHold.mockResolvedValue({
        id: 'hold-1',
        relatedEntityType: 'milestone',
        relatedEntityId: 'milestone-other',
      });
      talentMarketplaceService.assertMilestoneBelongsToContract.mockRejectedValue(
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
      talentMarketplaceService.assertContractParty.mockResolvedValue({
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
      expect(
        talentMarketplaceService.assertMilestoneBelongsToContract,
      ).not.toHaveBeenCalled();
      expect(disputeProvider.create).not.toHaveBeenCalled();
    });
  });

  describe('listMyDisputes', () => {
    it('returns only the disputes raised by the caller', async () => {
      const disputes = [{ id: 'dispute-1' } as Dispute];
      disputeProvider.listByRaisedByUserId.mockResolvedValue(disputes);

      const result = await service.listMyDisputes('learner-1');

      expect(disputeProvider.listByRaisedByUserId).toHaveBeenCalledWith(
        'learner-1',
      );
      expect(result).toBe(disputes);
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
      disputeProvider.findById.mockResolvedValue({
        ...resolvedDispute(),
        status: DisputeStatus.OPEN,
      });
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
      const dispute = resolvedDispute({ escrowHoldId: null });
      disputeProvider.findById.mockResolvedValue({
        ...dispute,
        status: DisputeStatus.OPEN,
      });
      disputeProvider.resolve.mockResolvedValue(dispute);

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
      const dispute = resolvedDispute({
        category: DisputeCategory.CONTRACT,
        relatedEntityType: DisputeRelatedEntityType.CONTRACT,
        relatedEntityId: 'contract-1',
      });
      disputeProvider.findById.mockResolvedValue({
        ...dispute,
        status: DisputeStatus.OPEN,
      });
      disputeProvider.resolve.mockResolvedValue(dispute);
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
      expect(
        talentMarketplaceService.resolveMilestoneDispute,
      ).toHaveBeenCalledWith('milestone-1', MilestoneStatus.PAID);
      expect(bookingLifecycleProvider.resolveDispute).not.toHaveBeenCalled();
    });

    it('refunds escrow and cancels the linked milestone for a contract dispute', async () => {
      const dispute = resolvedDispute({
        category: DisputeCategory.CONTRACT,
        relatedEntityType: DisputeRelatedEntityType.CONTRACT,
        relatedEntityId: 'contract-1',
      });
      disputeProvider.findById.mockResolvedValue({
        ...dispute,
        status: DisputeStatus.OPEN,
      });
      disputeProvider.resolve.mockResolvedValue(dispute);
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
      expect(
        talentMarketplaceService.resolveMilestoneDispute,
      ).toHaveBeenCalledWith('milestone-1', MilestoneStatus.CANCELLED);
    });

    it('skips milestone reconciliation when a contract dispute has no escrow', async () => {
      const dispute = resolvedDispute({
        category: DisputeCategory.CONTRACT,
        relatedEntityType: DisputeRelatedEntityType.CONTRACT,
        relatedEntityId: 'contract-1',
        escrowHoldId: null,
      });
      disputeProvider.findById.mockResolvedValue({
        ...dispute,
        status: DisputeStatus.OPEN,
      });
      disputeProvider.resolve.mockResolvedValue(dispute);

      await service.resolveDispute(
        'dispute-1',
        DisputeResolution.REFUND_TO_PAYER,
        'Deliverables rejected',
        'admin-1',
      );

      expect(walletService.getEscrowHold).not.toHaveBeenCalled();
      expect(
        talentMarketplaceService.resolveMilestoneDispute,
      ).not.toHaveBeenCalled();
    });

    it('rejects an escrow hold that is not linked to a milestone', async () => {
      const dispute = resolvedDispute({
        category: DisputeCategory.CONTRACT,
        relatedEntityType: DisputeRelatedEntityType.CONTRACT,
        relatedEntityId: 'contract-1',
      });
      disputeProvider.findById.mockResolvedValue({
        ...dispute,
        status: DisputeStatus.OPEN,
      });
      disputeProvider.resolve.mockResolvedValue(dispute);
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
      expect(
        talentMarketplaceService.resolveMilestoneDispute,
      ).not.toHaveBeenCalled();
    });

    it('propagates when the dispute is already resolved', async () => {
      disputeProvider.findById.mockResolvedValue({
        ...resolvedDispute(),
        status: DisputeStatus.RESOLVED,
      });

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
