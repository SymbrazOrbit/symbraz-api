import { ApiProperty } from '@nestjs/swagger';
import { Booking } from '../entities/booking.entity';
import { ServiceListing } from '../entities/service-listing.entity';
import { User } from '../../user/user.entity';
import { BookingType } from '../enums/booking-type.enum';
import { BookingStatus } from '../enums/booking-status.enum';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';

export class BookingPartyDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ nullable: true, type: String })
  photoUrl: string | null;

  static fromUser(user: User): BookingPartyDto {
    const dto = new BookingPartyDto();
    dto.id = user.id;
    dto.displayName = user.displayName;
    dto.photoUrl = user.photoUrl ?? null;
    return dto;
  }
}

export class BookingListingSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  category: string;

  @ApiProperty()
  deliveryMode: string;

  @ApiProperty()
  tutorProfileId: string;

  static fromListing(listing: ServiceListing): BookingListingSummaryDto {
    const dto = new BookingListingSummaryDto();
    dto.id = listing.id;
    dto.title = listing.title;
    dto.category = listing.category;
    dto.deliveryMode = listing.deliveryMode;
    dto.tutorProfileId = listing.tutorProfileId;
    return dto;
  }
}

export class BookingDisplayResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  serviceListingId: string;

  @ApiProperty({ type: BookingListingSummaryDto })
  serviceListing: BookingListingSummaryDto;

  @ApiProperty()
  learnerUserId: string;

  @ApiProperty({ type: BookingPartyDto })
  learnerUser: BookingPartyDto;

  @ApiProperty()
  tutorUserId: string;

  @ApiProperty({ type: BookingPartyDto })
  tutorUser: BookingPartyDto;

  @ApiProperty({ enum: BookingType })
  bookingType: BookingType;

  @ApiProperty({ enum: BookingStatus })
  status: BookingStatus;

  @ApiProperty()
  scheduledStartAt: Date;

  @ApiProperty()
  scheduledEndAt: Date;

  @ApiProperty()
  timezone: string;

  @ApiProperty()
  price: string;

  @ApiProperty({ enum: CurrencyCode })
  currency: CurrencyCode;

  @ApiProperty()
  commissionPercent: string;

  @ApiProperty({ nullable: true, type: String })
  escrowHoldId: string | null;

  @ApiProperty({ nullable: true, type: String })
  cancellationReason: string | null;

  @ApiProperty({ nullable: true, type: Date })
  completedAt: Date | null;

  @ApiProperty({ nullable: true, type: Date })
  learnerCompletionConfirmedAt: Date | null;

  @ApiProperty({ nullable: true, type: Date })
  tutorCompletionConfirmedAt: Date | null;

  @ApiProperty({ nullable: true, type: Date })
  cancelledAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export function toBookingDisplayResponse(
  booking: Booking,
): BookingDisplayResponseDto {
  const dto = new BookingDisplayResponseDto();
  dto.id = booking.id;
  dto.serviceListingId = booking.serviceListingId;
  dto.serviceListing = BookingListingSummaryDto.fromListing(
    booking.serviceListing,
  );
  dto.learnerUserId = booking.learnerUserId;
  dto.learnerUser = BookingPartyDto.fromUser(booking.learnerUser);
  dto.tutorUserId = booking.tutorUserId;
  dto.tutorUser = BookingPartyDto.fromUser(booking.tutorUser);
  dto.bookingType = booking.bookingType;
  dto.status = booking.status;
  dto.scheduledStartAt = booking.scheduledStartAt;
  dto.scheduledEndAt = booking.scheduledEndAt;
  dto.timezone = booking.timezone;
  dto.price = booking.price;
  dto.currency = booking.currency;
  dto.commissionPercent = booking.commissionPercent;
  dto.escrowHoldId = booking.escrowHoldId ?? null;
  dto.cancellationReason = booking.cancellationReason ?? null;
  dto.completedAt = booking.completedAt ?? null;
  dto.learnerCompletionConfirmedAt =
    booking.learnerCompletionConfirmedAt ?? null;
  dto.tutorCompletionConfirmedAt = booking.tutorCompletionConfirmedAt ?? null;
  dto.cancelledAt = booking.cancelledAt ?? null;
  dto.createdAt = booking.createdAt;
  dto.updatedAt = booking.updatedAt;
  return dto;
}
