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
import { Dispute } from './entities/dispute.entity';
import { Booking } from '../learning-marketplace/entities/booking.entity';
import { Contract } from '../talent-marketplace/entities/contract.entity';
import { Milestone } from '../talent-marketplace/entities/milestone.entity';
import { EscrowHold } from '../wallet/entities/escrow-hold.entity';

describe('AdminService createDispute party validation', () => {
  let service: AdminService;

  const disputeProvider = {
    create: jest.fn<(data: Partial<Dispute>) => Promise<Dispute>>(),
  };
  const bookingLifecycleProvider = {
    assertPartyToBooking:
      jest.fn<(id: string, userId: string) => Promise<Booking>>(),
  };
  const contractProvider = {
    assertPartyToContract:
      jest.fn<(id: string, userId: string) => Promise<Contract>>(),
  };
  const milestoneProvider = {
    assertBelongsToContract:
      jest.fn<(id: string, contractId: string) => Promise<Milestone>>(),
  };
  const walletService = {
    getEscrowHold: jest.fn<(id: string) => Promise<EscrowHold>>(),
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
        { provide: AuditLogProvider, useValue: {} },
        { provide: DisputeProvider, useValue: disputeProvider },
        { provide: UserService, useValue: {} },
        { provide: WalletService, useValue: walletService },
        {
          provide: BookingLifecycleProvider,
          useValue: bookingLifecycleProvider,
        },
        { provide: ContractProvider, useValue: contractProvider },
        { provide: MilestoneProvider, useValue: milestoneProvider },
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
});
