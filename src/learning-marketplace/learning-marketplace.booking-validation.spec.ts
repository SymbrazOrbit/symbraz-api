import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { LearningMarketplaceService } from './learning-marketplace.service';
import { ServiceListingProvider } from './providers/service-listing.provider';
import { ServiceListingSearchProvider } from './providers/service-listing-search.provider';
import { BookingLifecycleProvider } from './providers/booking-lifecycle.provider';
import { AvailabilityProvider } from './providers/availability.provider';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { WalletService } from '../wallet/wallet.service';
import { CommunicationService } from '../communication/communication.service';
import { DisputeOrchestratorProvider } from '../admin/providers/dispute-orchestrator.provider';
import { TutorAvailabilityService } from '../tutor-availability/tutor-availability.service';
import { BookingType } from './enums/booking-type.enum';
import { BookingStatus } from './enums/booking-status.enum';

describe('LearningMarketplaceService booking validation', () => {
  let service: LearningMarketplaceService;
  let listingProvider: { findPublishedById: jest.Mock };
  let bookingProvider: {
    listActiveForTutorInRange: jest.Mock;
    create: jest.Mock;
    attachEscrowHold: jest.Mock;
  };
  let tutorAvailabilityService: { assertSlotAvailable: jest.Mock };

  const listing = {
    id: 'listing-1',
    tutorProfileId: 'profile-1',
    tutorUserId: 'tutor-1',
    timezone: 'Africa/Lagos',
    price: '100.00',
    currency: 'USD',
  };

  beforeEach(async () => {
    listingProvider = {
      findPublishedById: jest.fn().mockResolvedValue(listing),
    };
    bookingProvider = {
      listActiveForTutorInRange: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'booking-1' }),
      attachEscrowHold: jest.fn().mockResolvedValue({
        id: 'booking-1',
        status: BookingStatus.PENDING_TUTOR_ACCEPTANCE,
        scheduledStartAt: new Date('2026-08-10T10:00:00.000Z'),
        scheduledEndAt: new Date('2026-08-10T11:00:00.000Z'),
        serviceListing: listing,
        learnerUser: {
          id: 'learner-1',
          displayName: 'Learner',
          photoUrl: null,
        },
        tutorUser: { id: 'tutor-1', displayName: 'Tutor', photoUrl: null },
      }),
    };
    tutorAvailabilityService = {
      assertSlotAvailable: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LearningMarketplaceService,
        { provide: ServiceListingProvider, useValue: listingProvider },
        { provide: ServiceListingSearchProvider, useValue: {} },
        { provide: BookingLifecycleProvider, useValue: bookingProvider },
        { provide: AvailabilityProvider, useValue: {} },
        { provide: TutorProfileService, useValue: {} },
        {
          provide: WalletService,
          useValue: {
            createEscrowHold: jest.fn().mockResolvedValue({ id: 'escrow-1' }),
          },
        },
        {
          provide: CommunicationService,
          useValue: { createWorkspaceForEntity: jest.fn() },
        },
        { provide: DisputeOrchestratorProvider, useValue: {} },
        {
          provide: TutorAvailabilityService,
          useValue: tutorAvailabilityService,
        },
      ],
    }).compile();

    service = module.get(LearningMarketplaceService);
  });

  const validDto = {
    serviceListingId: 'listing-1',
    bookingType: BookingType.SCHEDULED,
    scheduledStartAt: '2030-08-10T10:00:00.000Z',
    scheduledEndAt: '2030-08-10T11:00:00.000Z',
  };

  it('rejects a booking outside tutor availability', async () => {
    tutorAvailabilityService.assertSlotAvailable.mockRejectedValueOnce(
      new BadRequestException('Requested time is outside tutor availability'),
    );

    await expect(service.createBooking('learner-1', validDto)).rejects.toThrow(
      BadRequestException,
    );
    expect(bookingProvider.create).not.toHaveBeenCalled();
  });

  it('rejects an overlapping active booking with 409', async () => {
    bookingProvider.listActiveForTutorInRange.mockResolvedValue([
      { id: 'existing-booking' },
    ]);

    await expect(service.createBooking('learner-1', validDto)).rejects.toThrow(
      ConflictException,
    );
    await expect(service.createBooking('learner-1', validDto)).rejects.toThrow(
      'That time slot was just taken',
    );
    expect(bookingProvider.create).not.toHaveBeenCalled();
  });

  it('rejects unsupported durations and past start times', async () => {
    await expect(
      service.createBooking('learner-1', {
        ...validDto,
        scheduledEndAt: '2030-08-10T10:10:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createBooking('learner-1', {
        ...validDto,
        scheduledStartAt: '2020-01-01T10:00:00.000Z',
        scheduledEndAt: '2020-01-01T11:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
