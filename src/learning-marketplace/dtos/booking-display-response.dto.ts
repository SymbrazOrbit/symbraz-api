import { ApiProperty } from '@nestjs/swagger';
import { Booking } from '../entities/booking.entity';
import { User } from '../../user/user.entity';

export class BookingPartyDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ nullable: true })
  photoUrl: string | null;
}

/**
 * Booking.learnerUser / Booking.tutorUser are full User entities (loaded so
 * the bookings list can show who the session is with). Neither party should
 * see the other's passwordHash, email, phone or status, so this trims both
 * relations down to display-only fields before the entity ever reaches a
 * controller response - same reasoning as
 * tutor-profile/dtos/tutor-profile-public-response.dto.ts.
 */
export type BookingDisplayResponseDto = Omit<
  Booking,
  'learnerUser' | 'tutorUser'
> & {
  learnerUser: BookingPartyDto;
  tutorUser: BookingPartyDto;
};

function toBookingParty(user: User): BookingPartyDto {
  return {
    id: user.id,
    displayName: user.displayName,
    photoUrl: user.photoUrl ?? null,
  };
}

export function toBookingDisplayResponse(
  booking: Booking,
): BookingDisplayResponseDto {
  const { learnerUser, tutorUser, ...rest } = booking;

  return {
    ...rest,
    learnerUser: toBookingParty(learnerUser),
    tutorUser: toBookingParty(tutorUser),
  };
}
