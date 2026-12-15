import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { LearningMarketplaceService } from './learning-marketplace.service';
import { ServiceListingProvider } from './providers/service-listing.provider';
import { ServiceListingSearchProvider } from './providers/service-listing-search.provider';
import { BookingLifecycleProvider } from './providers/booking-lifecycle.provider';
import { AvailabilityProvider } from './providers/availability.provider';
import { DisputeOrchestratorProvider } from '../admin/providers/dispute-orchestrator.provider';
import { Dispute } from '../admin/entities/dispute.entity';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { WalletService } from '../wallet/wallet.service';
import { CommunicationService } from '../communication/communication.service';
import { BookingStatus } from './enums/booking-status.enum';
import { ServiceStatus } from './enums/service-status.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';

describe('LearningMarketplaceService', () => {
  let service: LearningMarketplaceService;
  let listingProvider: { setStatus: jest.Mock };
  let bookingProvider: { complete: jest.Mock };
  let tutorProfileService: { assertKycVerified: jest.Mock };
  let walletService: {
    createEscrowHold: jest.Mock;
    releaseEscrow: jest.Mock;
    refundEscrow: jest.Mock;
    disputeEscrow: jest.Mock;
  };
  let disputeOrchestratorProvider: {
    createBookingDispute: jest.Mock;
  };

  beforeEach(async () => {
    listingProvider = { setStatus: jest.fn() };
    bookingProvider = { complete: jest.fn() };
    tutorProfileService = {
      assertKycVerified: jest.fn(() => Promise.resolve()),
    };
    walletService = {
      createEscrowHold: jest.fn(),
      releaseEscrow: jest.fn(),
      refundEscrow: jest.fn(),
      disputeEscrow: jest.fn(),
    };
    disputeOrchestratorProvider = {
      createBookingDispute: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LearningMarketplaceService,
        { provide: ServiceListingProvider, useValue: listingProvider },
        { provide: ServiceListingSearchProvider, useValue: {} },
        { provide: BookingLifecycleProvider, useValue: bookingProvider },
        { provide: AvailabilityProvider, useValue: {} },
        { provide: TutorProfileService, useValue: tutorProfileService },
        { provide: WalletService, useValue: walletService },
        { provide: CommunicationService, useValue: {} },
        {
          provide: DisputeOrchestratorProvider,
          useValue: disputeOrchestratorProvider,
        },
      ],
    }).compile();

    service = module.get(LearningMarketplaceService);
  });

  describe('publishListing (KYC gate)', () => {
    it('publishes a listing when the tutor is KYC-verified', async () => {
      listingProvider.setStatus.mockResolvedValue({
        id: 'listing-1',
        status: ServiceStatus.PUBLISHED,
      });

      const result = await service.publishListing('listing-1', 'tutor-1');

      expect(tutorProfileService.assertKycVerified).toHaveBeenCalledWith(
        'tutor-1',
        'Tutor KYC verification is required before offering services',
      );
      expect(listingProvider.setStatus).toHaveBeenCalledWith(
        'listing-1',
        'tutor-1',
        ServiceStatus.PUBLISHED,
      );
      expect(result.status).toBe(ServiceStatus.PUBLISHED);
    });

    it('refuses to publish when the tutor is not KYC-verified', async () => {
      tutorProfileService.assertKycVerified.mockRejectedValueOnce(
        new ForbiddenException(
          'Tutor KYC verification is required before offering services',
        ),
      );

      await expect(
        service.publishListing('listing-1', 'tutor-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(listingProvider.setStatus).not.toHaveBeenCalled();
    });
  });

  it('does not release escrow when only one party has confirmed', async () => {
    bookingProvider.complete.mockResolvedValue({
      id: 'booking-1',
      status: BookingStatus.CONFIRMED,
      escrowHoldId: 'escrow-1',
      serviceListing: {
        id: 'listing-1',
        title: 'Math tutoring',
        category: 'Tutoring',
        deliveryMode: 'ONLINE',
        tutorProfileId: 'tutor-profile-1',
      },
      learnerUser: {
        id: 'learner-1',
        displayName: 'Learner One',
        photoUrl: null,
      },
      tutorUser: {
        id: 'tutor-1',
        displayName: 'Tutor One',
        photoUrl: 'https://example.com/tutor.png',
      },
    });

    await service.completeBooking('booking-1', 'learner-1');

    expect(walletService.releaseEscrow).not.toHaveBeenCalled();
  });

  it('releases escrow once the booking is COMPLETED (both parties confirmed)', async () => {
    bookingProvider.complete.mockResolvedValue({
      id: 'booking-1',
      status: BookingStatus.COMPLETED,
      escrowHoldId: 'escrow-1',
      serviceListing: {
        id: 'listing-1',
        title: 'Math tutoring',
        category: 'Tutoring',
        deliveryMode: 'ONLINE',
        tutorProfileId: 'tutor-profile-1',
      },
      learnerUser: {
        id: 'learner-1',
        displayName: 'Learner One',
        photoUrl: null,
      },
      tutorUser: {
        id: 'tutor-1',
        displayName: 'Tutor One',
        photoUrl: 'https://example.com/tutor.png',
      },
    });

    await service.completeBooking('booking-1', 'tutor-1');

    expect(walletService.releaseEscrow).toHaveBeenCalledTimes(1);
    expect(walletService.releaseEscrow).toHaveBeenCalledWith(
      'escrow-1',
      EscrowReleaseTrigger.SESSION_COMPLETED,
    );
  });

  it('delegates booking disputes to the unified dispute orchestrator', async () => {
    const dispute = { id: 'dispute-1' } as Dispute;
    disputeOrchestratorProvider.createBookingDispute.mockResolvedValue(dispute);

    const result = await service.disputeBooking(
      'booking-1',
      'learner-1',
      'The tutor did not attend the session.',
    );

    expect(
      disputeOrchestratorProvider.createBookingDispute,
    ).toHaveBeenCalledWith(
      'learner-1',
      'booking-1',
      'The tutor did not attend the session.',
    );
    expect(result).toBe(dispute);
  });
});
