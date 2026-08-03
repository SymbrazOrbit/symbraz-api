import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { ServiceListing } from './service-listing.entity';
import { User } from '../../user/user.entity';
import { EscrowHold } from '../../wallet/entities/escrow-hold.entity';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { BookingType } from '../enums/booking-type.enum';
import { BookingStatus } from '../enums/booking-status.enum';

@Entity('bookings')
export class Booking extends BaseEntity {
  @Column({ name: 'service_listing_id' })
  serviceListingId: string;

  @ManyToOne(() => ServiceListing, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'service_listing_id' })
  serviceListing: ServiceListing;

  @Column({ name: 'learner_user_id' })
  learnerUserId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'learner_user_id' })
  learnerUser: User;

  @Column({ name: 'tutor_user_id' })
  tutorUserId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tutor_user_id' })
  tutorUser: User;

  @Column({ type: 'enum', enum: BookingType, name: 'booking_type' })
  bookingType: BookingType;

  @Column({
    type: 'enum',
    enum: BookingStatus,
    default: BookingStatus.PENDING_TUTOR_ACCEPTANCE,
  })
  status: BookingStatus;

  @Column({ name: 'scheduled_start_at', type: 'timestamptz' })
  scheduledStartAt: Date;

  @Column({ name: 'scheduled_end_at', type: 'timestamptz' })
  scheduledEndAt: Date;

  @Column({ default: 'UTC' })
  timezone: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  price: string;

  @Column({ type: 'enum', enum: CurrencyCode })
  currency: CurrencyCode;

  @Column({
    name: 'commission_percent',
    type: 'numeric',
    precision: 5,
    scale: 2,
  })
  commissionPercent: string;

  @Column({ name: 'escrow_hold_id', nullable: true })
  escrowHoldId: string;

  @ManyToOne(() => EscrowHold, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'escrow_hold_id' })
  escrowHold: EscrowHold;

  @Column({ name: 'cancellation_reason', type: 'text', nullable: true })
  cancellationReason: string | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date;

  @Column({
    name: 'learner_completion_confirmed_at',
    type: 'timestamptz',
    nullable: true,
  })
  learnerCompletionConfirmedAt: Date | null;

  @Column({
    name: 'tutor_completion_confirmed_at',
    type: 'timestamptz',
    nullable: true,
  })
  tutorCompletionConfirmedAt: Date | null;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date;
}
