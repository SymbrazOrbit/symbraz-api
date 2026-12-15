import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServiceListing } from './entities/service-listing.entity';
import { Booking } from './entities/booking.entity';
import { LearningMarketplaceService } from './learning-marketplace.service';
import { LearningMarketplaceController } from './learning-marketplace.controller';
import { ServiceListingProvider } from './providers/service-listing.provider';
import { BookingLifecycleProvider } from './providers/booking-lifecycle.provider';
import { TutorProfileModule } from '../tutor-profile/tutor-profile.module';
import { WalletModule } from '../wallet/wallet.module';
import { CommunicationModule } from 'src/communication/communication.module';
import { UserModule } from '../user/user.module';
import { RequireVerifiedGuard } from '../auth/guards/require-verified.guard';
import { ServiceListingSearchProvider } from './providers/service-listing-search.provider';
import { AvailabilityProvider } from './providers/availability.provider';
import { AdminModule } from '../admin/admin.module';
import { TutorAvailabilityModule } from '../tutor-availability/tutor-availability.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ServiceListing, Booking]),
    TutorProfileModule,
    WalletModule,
    CommunicationModule,
    UserModule,
    forwardRef(() => AdminModule),
    TutorAvailabilityModule,
  ],
  controllers: [LearningMarketplaceController],
  providers: [
    LearningMarketplaceService,
    ServiceListingProvider,
    ServiceListingSearchProvider,
    BookingLifecycleProvider,
    AvailabilityProvider,
    RequireVerifiedGuard,
  ],
  exports: [LearningMarketplaceService, BookingLifecycleProvider],
})
export class LearningMarketplaceModule {}
