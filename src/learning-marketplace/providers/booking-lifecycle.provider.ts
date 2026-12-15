import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enums/booking-status.enum';

@Injectable()
export class BookingLifecycleProvider {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
  ) {}

  async create(
    data: Partial<Booking>,
    manager?: EntityManager,
  ): Promise<Booking> {
    const repository = manager
      ? manager.getRepository(Booking)
      : this.bookingRepository;
    const booking = repository.create(data);
    return repository.save(booking);
  }

  async attachEscrowHold(
    bookingId: string,
    escrowHoldId: string,
  ): Promise<Booking> {
    const booking = await this.findByIdWithRelations(bookingId);
    booking.escrowHoldId = escrowHoldId;
    return this.bookingRepository.save(booking);
  }

  async findById(id: string): Promise<Booking> {
    const booking = await this.bookingRepository.findOne({ where: { id } });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  /**
   * Same lookup as findById, but with the relations a display surface needs
   * (listing title, learner/tutor display name and photo) so the frontend
   * does not have to make a follow-up call per booking.
   */
  async findByIdWithRelations(id: string): Promise<Booking> {
    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: ['serviceListing', 'learnerUser', 'tutorUser'],
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  /**
   * Active (non-declined, non-cancelled) bookings for a tutor whose scheduled
   * window overlaps the given range. Used by the availability endpoint to
   * exclude already-booked time slots.
   */
  async listActiveForTutorInRange(
    tutorUserId: string,
    rangeStart: Date,
    rangeEnd: Date,
    manager?: EntityManager,
  ): Promise<Booking[]> {
    const repository = manager
      ? manager.getRepository(Booking)
      : this.bookingRepository;

    return repository
      .createQueryBuilder('booking')
      .where('booking.tutor_user_id = :tutorUserId', { tutorUserId })
      .andWhere('booking.status NOT IN (:...excludedStatuses)', {
        excludedStatuses: [BookingStatus.DECLINED, BookingStatus.CANCELLED],
      })
      .andWhere('booking.scheduled_start_at < :rangeEnd', { rangeEnd })
      .andWhere('booking.scheduled_end_at > :rangeStart', { rangeStart })
      .getMany();
  }

  async assertPartyToBooking(id: string, userId: string): Promise<Booking> {
    const booking = await this.findById(id);

    if (booking.learnerUserId !== userId && booking.tutorUserId !== userId) {
      throw new ForbiddenException('You are not party to this booking');
    }

    return booking;
  }

  async accept(id: string, tutorUserId: string): Promise<Booking> {
    const booking = await this.transition(id, tutorUserId, 'tutor', [
      BookingStatus.PENDING_TUTOR_ACCEPTANCE,
    ]);

    booking.status = BookingStatus.CONFIRMED;
    return this.bookingRepository.save(booking);
  }

  async decline(
    id: string,
    tutorUserId: string,
    reason?: string,
  ): Promise<Booking> {
    const booking = await this.transition(id, tutorUserId, 'tutor', [
      BookingStatus.PENDING_TUTOR_ACCEPTANCE,
    ]);

    booking.status = BookingStatus.DECLINED;
    booking.cancellationReason = reason ?? null;
    return this.bookingRepository.save(booking);
  }

  async cancel(id: string, userId: string, reason?: string): Promise<Booking> {
    const booking = await this.findByIdWithRelations(id);

    if (booking.learnerUserId !== userId && booking.tutorUserId !== userId) {
      throw new ForbiddenException('You are not party to this booking');
    }

    if (
      booking.status !== BookingStatus.PENDING_TUTOR_ACCEPTANCE &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      throw new BadRequestException(
        'Booking cannot be cancelled from its current status',
      );
    }

    booking.status = BookingStatus.CANCELLED;
    booking.cancellationReason = reason ?? null;
    booking.cancelledAt = new Date();

    return this.bookingRepository.save(booking);
  }

  /**
   * Two-party confirmation: each side (learner and tutor) must call this once
   * before the booking transitions to COMPLETED. Escrow release is only
   * triggered by the caller (LearningMarketplaceService) once the status
   * actually becomes COMPLETED, so a single unilateral call can never release
   * funds. A party that already confirmed cannot confirm again.
   */
  async complete(id: string, userId: string): Promise<Booking> {
    const booking = await this.findByIdWithRelations(id);

    if (booking.learnerUserId !== userId && booking.tutorUserId !== userId) {
      throw new ForbiddenException('You are not party to this booking');
    }

    if (
      booking.status !== BookingStatus.CONFIRMED &&
      booking.status !== BookingStatus.IN_PROGRESS
    ) {
      throw new BadRequestException('Booking is not in a completable state');
    }

    const now = new Date();
    const isLearner = booking.learnerUserId === userId;

    if (isLearner) {
      if (booking.learnerCompletionConfirmedAt) {
        throw new BadRequestException(
          'You have already confirmed completion of this booking',
        );
      }
      booking.learnerCompletionConfirmedAt = now;
    } else {
      if (booking.tutorCompletionConfirmedAt) {
        throw new BadRequestException(
          'You have already confirmed completion of this booking',
        );
      }
      booking.tutorCompletionConfirmedAt = now;
    }

    if (
      booking.learnerCompletionConfirmedAt &&
      booking.tutorCompletionConfirmedAt
    ) {
      booking.status = BookingStatus.COMPLETED;
      booking.completedAt = now;
    }

    return this.bookingRepository.save(booking);
  }

  async dispute(
    id: string,
    userId: string,
    manager?: EntityManager,
  ): Promise<Booking> {
    const repository = manager
      ? manager.getRepository(Booking)
      : this.bookingRepository;
    const booking = await repository.findOne({ where: { id } });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.learnerUserId !== userId && booking.tutorUserId !== userId) {
      throw new ForbiddenException('You are not party to this booking');
    }

    booking.status = BookingStatus.DISPUTED;
    return repository.save(booking);
  }

  async resolveDispute(
    id: string,
    targetStatus: BookingStatus,
    notes?: string,
  ): Promise<Booking> {
    const booking = await this.findById(id);

    if (
      targetStatus !== BookingStatus.COMPLETED &&
      targetStatus !== BookingStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Dispute resolution must complete or cancel the booking',
      );
    }

    if (booking.status === targetStatus) {
      return booking;
    }

    if (
      booking.status === BookingStatus.COMPLETED ||
      booking.status === BookingStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Booking is already completed or cancelled',
      );
    }

    if (targetStatus === BookingStatus.COMPLETED) {
      booking.completedAt = new Date();
    } else {
      booking.cancelledAt = new Date();
      booking.cancellationReason = notes ?? null;
    }

    booking.status = targetStatus;
    return this.bookingRepository.save(booking);
  }

  async listForUser(userId: string): Promise<Booking[]> {
    return this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.serviceListing', 'serviceListing')
      .leftJoinAndSelect('booking.learnerUser', 'learnerUser')
      .leftJoinAndSelect('booking.tutorUser', 'tutorUser')
      .where(
        'booking.learner_user_id = :userId OR booking.tutor_user_id = :userId',
        { userId },
      )
      .orderBy('booking.scheduled_start_at', 'DESC')
      .getMany();
  }

  private async transition(
    id: string,
    userId: string,
    requiredParty: 'tutor' | 'learner',
    allowedStatuses: BookingStatus[],
  ): Promise<Booking> {
    const booking = await this.findByIdWithRelations(id);

    const partyId =
      requiredParty === 'tutor' ? booking.tutorUserId : booking.learnerUserId;

    if (partyId !== userId) {
      throw new ForbiddenException(
        `Only the ${requiredParty} on this booking can perform this action`,
      );
    }

    if (!allowedStatuses.includes(booking.status)) {
      throw new BadRequestException(
        'Booking is not in a valid state for this action',
      );
    }

    return booking;
  }
}
