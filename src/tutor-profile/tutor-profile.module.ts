import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TutorProfile } from './entities/tutor-profile.entity';
import { TutorEducation } from './entities/tutor-education.entity';
import { TutorCertification } from './entities/tutor-certification.entity';
import { TutorWorkExperience } from './entities/tutor-work-experience.entity';
import { TutorPortfolioItem } from './entities/tutor-portfolio-item.entity';
import { TutorKyc } from './entities/tutor-kyc.entity';
import { TutorProfileService } from './tutor-profile.service';
import { TutorProfileController } from './tutor-profile.controller';
import { TutorProfileCoreProvider } from './providers/tutor-profile-core.provider';
import { TutorEducationProvider } from './providers/tutor-education.provider';
import { TutorCertificationProvider } from './providers/tutor-certification.provider';
import { TutorWorkExperienceProvider } from './providers/tutor-work-experience.provider';
import { TutorPortfolioProvider } from './providers/tutor-portfolio.provider';
import { TutorKycProvider } from './providers/tutor-kyc.provider';
import { UserModule } from '../user/user.module';
import { AdminModule } from 'src/admin/admin.module';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TutorProfile,
      TutorEducation,
      TutorCertification,
      TutorWorkExperience,
      TutorPortfolioItem,
      TutorKyc,
    ]),
    forwardRef(() => AdminModule),
    UserModule,
    AuthModule
  ],
  controllers: [TutorProfileController],
  providers: [
    TutorProfileService,
    TutorProfileCoreProvider,
    TutorEducationProvider,
    TutorCertificationProvider,
    TutorWorkExperienceProvider,
    TutorPortfolioProvider,
    TutorKycProvider,
  ],
  exports: [TutorProfileService],
})
export class TutorProfileModule {}
