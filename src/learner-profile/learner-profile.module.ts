import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LearnerProfile } from './entities/learner-profile.entity';
import { LearnerProfileService } from './learner-profile.service';
import { LearnerProfileController } from './learner-profile.controller';
import { LearnerProfileCoreProvider } from './providers/learner-profile-core.provider';
import { UserModule } from '../user/user.module';

@Module({
  imports: [TypeOrmModule.forFeature([LearnerProfile]), UserModule],
  controllers: [LearnerProfileController],
  providers: [LearnerProfileService, LearnerProfileCoreProvider],
  exports: [LearnerProfileService],
})
export class LearnerProfileModule {}
