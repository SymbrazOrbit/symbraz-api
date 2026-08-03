import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingLifecycleProvider } from './booking-lifecycle.provider';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';

describe('BookingLifecycleProvider', () => {
  const LEARNER_ID = 'learner-1';
  const TUTOR_ID = 'tutor-1';
  const STRANGER_ID = 'stranger-1';
  const BOOKING_ID = 'booking-1';

  let provider: BookingLifecycleProvider;
  let bookingRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };

  function bookingWith(overrides: Partial<Booking> = {}): Booking {
    return {
      id: BOOKING_ID,
      learnerUserId: LEARNER_ID,
      tutorUserId: TUTOR_ID,
      status: BookingStatus.CONFIRMED,
      learnerCompletionConfirmedAt: null,
      tutorCompletionConfirmedAt: null,
      completedAt: null,
      ...overrides,
    } as Booking;
  }

  beforeEach(async () => {
    bookingRepo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
    bookingRepo.save.mockImplementation((booking: Booking) =>
      Promise.resolve(booking),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingLifecycleProvider,
        { provide: getRepositoryToken(Booking), useValue: bookingRepo },
      ],
    }).compile();

    provider = module.get(BookingLifecycleProvider);
  });

  describe('complete (two-party confirmation)', () => {
    it('records the first confirmation without completing the booking', async () => {
      bookingRepo.findOne.mockResolvedValue(bookingWith());

      const result = await provider.complete(BOOKING_ID, LEARNER_ID);

      expect(result.status).toBe(BookingStatus.CONFIRMED);
      expect(result.learnerCompletionConfirmedAt).toBeInstanceOf(Date);
      expect(result.tutorCompletionConfirmedAt).toBeNull();
      expect(result.completedAt).toBeNull();
    });

    it('completes the booking only once both parties have confirmed', async () => {
      bookingRepo.findOne.mockResolvedValue(bookingWith());
      await provider.complete(BOOKING_ID, LEARNER_ID);

      bookingRepo.findOne.mockResolvedValue(
        bookingWith({ learnerCompletionConfirmedAt: new Date() }),
      );

      const result = await provider.complete(BOOKING_ID, TUTOR_ID);

      expect(result.status).toBe(BookingStatus.COMPLETED);
      expect(result.tutorCompletionConfirmedAt).toBeInstanceOf(Date);
      expect(result.completedAt).toBeInstanceOf(Date);
    });

    it('rejects a second confirmation from the same party', async () => {
      bookingRepo.findOne.mockResolvedValue(
        bookingWith({ learnerCompletionConfirmedAt: new Date() }),
      );

      await expect(provider.complete(BOOKING_ID, LEARNER_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects a user who is not a party to the booking', async () => {
      bookingRepo.findOne.mockResolvedValue(bookingWith());

      await expect(provider.complete(BOOKING_ID, STRANGER_ID)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('rejects completion when the booking is not in a completable state', async () => {
      bookingRepo.findOne.mockResolvedValue(
        bookingWith({ status: BookingStatus.CANCELLED }),
      );

      await expect(provider.complete(BOOKING_ID, LEARNER_ID)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
