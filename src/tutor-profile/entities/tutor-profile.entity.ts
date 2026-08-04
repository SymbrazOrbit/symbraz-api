import { Column, Entity, JoinColumn, OneToMany, OneToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { type ITeachingExperience } from '../interfaces/teaching-experience.interface';
import { type IConsultingExperience } from '../interfaces/consulting-experience.interface';
import { type IAvailabilitySchedule } from '../interfaces/availability-schedule.interface';
import { type IPricing } from '../interfaces/pricing.interface';
import { TutorKycStatus } from '../enums/tutor-kyc-status.enum';
import { TutorEducation } from './tutor-education.entity';
import { TutorCertification } from './tutor-certification.entity';
import { TutorWorkExperience } from './tutor-work-experience.entity';
import { TutorPortfolioItem } from './tutor-portfolio-item.entity';
import { TutorKyc } from './tutor-kyc.entity';

@Entity('tutor_profiles')
export class TutorProfile extends BaseEntity {
  @Column({ name: 'user_id', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: true })
  headline: string;

  @Column({ name: 'years_experience', type: 'int', default: 0 })
  yearsExperience: number;

  @Column({ type: 'text', array: true, name: 'expertise_areas', default: [] })
  expertiseAreas: string[];

  @Column({ type: 'text', array: true, name: 'industries_served', default: [] })
  industriesServed: string[];

  @Column({ type: 'jsonb', name: 'teaching_experience', nullable: true })
  teachingExperience: ITeachingExperience;

  @Column({ type: 'jsonb', name: 'consulting_experience', nullable: true })
  consultingExperience: IConsultingExperience;

  @Column({ type: 'jsonb', nullable: true })
  availability: IAvailabilitySchedule;

  @Column({ type: 'jsonb', nullable: true })
  pricing: IPricing;

  @Column({
    type: 'enum',
    enum: TutorKycStatus,
    name: 'kyc_status',
    default: TutorKycStatus.PENDING,
  })
  kycStatus: TutorKycStatus;

  @OneToMany(() => TutorKyc, (kycDocument) => kycDocument.tutorProfile)
  kycDocuments: TutorKyc[];

  @OneToMany(() => TutorEducation, (education) => education.tutorProfile)
  education: TutorEducation[];

  @OneToMany(
    () => TutorCertification,
    (certification) => certification.tutorProfile,
  )
  certifications: TutorCertification[];

  @OneToMany(
    () => TutorWorkExperience,
    (workExperience) => workExperience.tutorProfile,
  )
  workExperience: TutorWorkExperience[];

  @OneToMany(() => TutorPortfolioItem, (item) => item.tutorProfile)
  portfolioItems: TutorPortfolioItem[];
}
