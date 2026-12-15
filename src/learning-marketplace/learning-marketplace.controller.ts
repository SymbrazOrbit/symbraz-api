import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { LearningMarketplaceService } from './learning-marketplace.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { RequireVerifiedGuard } from '../auth/guards/require-verified.guard';
import { RequireRoleGuard } from '../auth/guards/require-role.guard';
import { RequireRole } from '../common/decorators/require-role.decorator';
import { Public } from '../common/decorators/public.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateServiceListingDto } from './dtos/create-service-listing.dto';
import { UpdateServiceListingDto } from './dtos/update-service-listing.dto';
import { CreateBookingDto } from './dtos/create-booking.dto';
import { CancelBookingDto } from './dtos/cancel-booking.dto';
import { DisputeBookingDto } from './dtos/dispute-booking.dto';
import { SearchServiceListingsQueryDto } from './dtos/search-service-listings-query.dto';
import { ServiceListingSearchItemDto } from './dtos/service-listing-search-result.dto';
import { AvailabilityQueryDto } from './dtos/availability-query.dto';
import { AvailabilityResponseDto } from './dtos/availability-slot-response.dto';
import { ServiceListing } from './entities/service-listing.entity';
import { BookingDisplayResponseDto } from './dtos/booking-display-response.dto';
import { Dispute } from '../admin/entities/dispute.entity';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';
import {
  ApiPaginatedResponse,
  ApiStandardArrayResponse,
  ApiStandardResponse,
} from '../common/decorators/api-standard-response.decorator';

@ApiTags('Learning Marketplace')
@ApiBearerAuth('access-token')
@Controller()
export class LearningMarketplaceController {
  constructor(private readonly service: LearningMarketplaceService) {}

  @Post('service-listings')
  @ApiOperation({
    summary: "Create a service listing under the caller's tutor profile",
  })
  @ApiStandardResponse(ServiceListing, 201)
  createListing(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateServiceListingDto,
  ) {
    return this.service.createListing(user.id, dto);
  }

  @Patch('service-listings/:id')
  @ApiOperation({ summary: 'Update a service listing (owner only)' })
  @ApiStandardResponse(ServiceListing)
  updateListing(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateServiceListingDto,
  ) {
    return this.service.updateListing(id, user.id, dto);
  }

  @Patch('service-listings/:id/publish')
  @ApiOperation({ summary: 'Publish a listing, making it bookable' })
  @ApiStandardResponse(ServiceListing)
  publishListing(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.publishListing(id, user.id);
  }

  @Patch('service-listings/:id/archive')
  @ApiOperation({
    summary: 'Archive a listing, removing it from search/booking',
  })
  @ApiStandardResponse(ServiceListing)
  archiveListing(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.archiveListing(id, user.id);
  }

  @Get('service-listings/me')
  @ApiOperation({
    summary: "List the caller's own service listings, any status",
  })
  @ApiStandardArrayResponse(ServiceListing)
  listMyListings(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyListings(user.id);
  }

  @Public()
  @Get('service-listings/:id')
  @ApiOperation({ summary: 'Get a service listing by id' })
  @ApiStandardResponse(ServiceListing)
  getListing(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getListing(id);
  }

  @Public()
  @Get('service-listings')
  @ApiOperation({
    summary: "Search published, KYC-verified tutors' service listings",
    description:
      'Powers the learner-facing "Book a tutor" search. Supports free-text ' +
      'search, category/deliveryMode/language/price filters, sorting and ' +
      'pagination. Each result is enriched with a tutor summary (name, photo, ' +
      'headline, years of experience) so the frontend does not need a second ' +
      'call per card.',
  })
  @ApiPaginatedResponse(ServiceListingSearchItemDto)
  search(@Query() query: SearchServiceListingsQueryDto) {
    return this.service.searchListings(query);
  }

  @Public()
  @Get('service-listings/:id/availability')
  @ApiOperation({
    summary: 'Get open booking slots for a listing on a given date',
    description:
      "Derived from the tutor's weekly availability schedule minus their " +
      'existing active bookings that day. Slot length defaults to 60 minutes.',
  })
  @ApiStandardResponse(AvailabilityResponseDto)
  getAvailability(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AvailabilityQueryDto,
  ) {
    return this.service.getAvailability(
      id,
      query.date,
      query.durationMinutes ?? 60,
    );
  }

  @UseGuards(RequireVerifiedGuard, RequireRoleGuard)
  @RequireRole(UserRole.LEARNER)
  @Post('bookings')
  @ApiOperation({
    summary: 'Book a published service listing (learner role required)',
    description:
      "Funds the escrow immediately from the learner's wallet balance, fails with insufficient balance if unfunded. Only users holding the LEARNER role may create bookings.",
  })
  @ApiResponse({
    status: 403,
    description:
      'Email and phone verification and the LEARNER role are required to perform this action',
  })
  @ApiStandardResponse(BookingDisplayResponseDto, 201)
  createBooking(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateBookingDto,
  ) {
    return this.service.createBooking(user.id, dto);
  }

  @Patch('bookings/:id/accept')
  @ApiOperation({ summary: 'Tutor accepts a pending booking' })
  @ApiStandardResponse(BookingDisplayResponseDto)
  acceptBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.acceptBooking(id, user.id);
  }

  @Patch('bookings/:id/decline')
  @ApiOperation({
    summary:
      'Tutor declines a pending booking, escrow is refunded to the learner',
  })
  @ApiStandardResponse(BookingDisplayResponseDto)
  declineBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CancelBookingDto,
  ) {
    return this.service.declineBooking(id, user.id, dto.reason);
  }

  @Patch('bookings/:id/cancel')
  @ApiOperation({
    summary: 'Cancel a pending or confirmed booking, escrow is refunded',
    description:
      'Cancellation policy fees (late-cancel / no-show) are not applied yet, refund is always full.',
  })
  @ApiStandardResponse(BookingDisplayResponseDto)
  cancelBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CancelBookingDto,
  ) {
    return this.service.cancelBooking(id, user.id, dto.reason);
  }

  @Patch('bookings/:id/complete')
  @ApiOperation({
    summary: 'Confirm a booking is complete (two-party)',
    description:
      'Both the learner and the tutor must confirm completion; escrow is released only once both sides have confirmed. A party that already confirmed cannot confirm again.',
  })
  @ApiStandardResponse(BookingDisplayResponseDto)
  completeBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.completeBooking(id, user.id);
  }

  @Patch('bookings/:id/dispute')
  @ApiOperation({
    summary: 'Dispute a booking, pausing escrow release/refund (deprecated)',
    description:
      'Deprecated: use POST /admin/disputes instead. Kept for backward compatibility and ' +
      'delegates to the unified dispute flow, creating one dispute record, marking the linked ' +
      'escrow as disputed, and setting the booking status to disputed in a single transaction.',
    deprecated: true,
  })
  @ApiStandardResponse(Dispute, 200)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'The booking is not in a disputable state, or the completed booking dispute window has expired',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'The caller is not a party to the booking',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'The booking does not exist',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'A dispute is already open for this booking',
  })
  disputeBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: DisputeBookingDto,
  ) {
    return this.service.disputeBooking(id, user.id, dto.reason);
  }

  @Get('bookings/me')
  @ApiOperation({
    summary: 'List all bookings the caller is party to, as learner or tutor',
  })
  @ApiStandardArrayResponse(BookingDisplayResponseDto)
  listMyBookings(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyBookings(user.id);
  }

  @Get('bookings/:id')
  @ApiOperation({ summary: 'Get a booking by id' })
  @ApiStandardResponse(BookingDisplayResponseDto)
  getBooking(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getBooking(id);
  }
}
