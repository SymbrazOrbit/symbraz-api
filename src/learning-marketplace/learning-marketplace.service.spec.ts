import { Test, TestingModule } from '@nestjs/testing';
import { LearningMarketplaceService } from './learning-marketplace.service';
import { ServiceListingProvider } from './providers/service-listing.provider';
import { BookingLifecycleProvider } from './providers/booking-lifecycle.provider';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { WalletService } from '../wallet/wallet.service';
import { CommunicationService } from '../communication/communication.service';
import { BookingStatus } from './enums/booking-status.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';

describe('LearningMarketplaceService.completeBooking', () => {
  let service: LearningMarketplaceService;
  let bookingProvider: { complete: jest.Mock };
  let walletService: {
    createEscrowHold: jest.Mock;
    releaseEscrow: jest.Mock;
    refundEscrow: jest.Mock;
    disputeEscrow: jest.Mock;
  };

  beforeEach(async () => {
    bookingProvider = { complete: jest.fn() };
    walletService = {
      createEscrowHold: jest.fn(),
      releaseEscrow: jest.fn(),
      refundEscrow: jest.fn(),
      disputeEscrow: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LearningMarketplaceService,
        { provide: ServiceListingProvider, useValue: {} },
        { provide: BookingLifecycleProvider, useValue: bookingProvider },
        { provide: TutorProfileService, useValue: {} },
        { provide: WalletService, useValue: walletService },
        { provide: CommunicationService, useValue: {} },
      ],
    }).compile();

    service = module.get(LearningMarketplaceService);
  });

  it('does not release escrow when only one party has confirmed', async () => {
    bookingProvider.complete.mockResolvedValue({
      id: 'booking-1',
      status: BookingStatus.CONFIRMED,
      escrowHoldId: 'escrow-1',
    });

    await service.completeBooking('booking-1', 'learner-1');

    expect(walletService.releaseEscrow).not.toHaveBeenCalled();
  });

  it('releases escrow once the booking is COMPLETED (both parties confirmed)', async () => {
    bookingProvider.complete.mockResolvedValue({
      id: 'booking-1',
      status: BookingStatus.COMPLETED,
      escrowHoldId: 'escrow-1',
    });

    await service.completeBooking('booking-1', 'tutor-1');

    expect(walletService.releaseEscrow).toHaveBeenCalledWith(
      'escrow-1',
      EscrowReleaseTrigger.SESSION_COMPLETED,
    );
  });
});
