import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TutorProfileModule } from '../tutor-profile/tutor-profile.module';
import { AvailabilityRule } from './entities/availability-rule.entity';
import { AvailabilityException } from './entities/availability-exception.entity';
import { AvailabilityRuleProvider } from './providers/availability-rule.provider';
import { AvailabilityExceptionProvider } from './providers/availability-exception.provider';
import { SlotGenerationProvider } from './providers/slot-generation.provider';
import { TimezoneProvider } from './providers/timezone.provider';
import { TutorAvailabilityService } from './tutor-availability.service';
import { TutorAvailabilityController } from './tutor-availability.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([AvailabilityRule, AvailabilityException]),
    TutorProfileModule,
  ],
  controllers: [TutorAvailabilityController],
  providers: [
    TutorAvailabilityService,
    AvailabilityRuleProvider,
    AvailabilityExceptionProvider,
    SlotGenerationProvider,
    TimezoneProvider,
  ],
  exports: [
    TutorAvailabilityService,
    AvailabilityRuleProvider,
    AvailabilityExceptionProvider,
    SlotGenerationProvider,
    TimezoneProvider,
  ],
})
export class TutorAvailabilityModule {}
