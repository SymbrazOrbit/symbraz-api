import { Module } from '@nestjs/common';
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

@Module({
  imports: [
    TypeOrmModule.forFeature([ServiceListing, Booking]),
    TutorProfileModule,
    WalletModule,
    CommunicationModule,
  ],
  controllers: [LearningMarketplaceController],
  providers: [
    LearningMarketplaceService,
    ServiceListingProvider,
    BookingLifecycleProvider,
  ],
  exports: [LearningMarketplaceService, BookingLifecycleProvider],
})
export class LearningMarketplaceModule {}
