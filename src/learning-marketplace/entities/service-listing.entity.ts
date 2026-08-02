import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { TutorProfile } from '../../tutor-profile/entities/tutor-profile.entity';
import { User } from '../../user/user.entity';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { DeliveryMode } from '../../tutor-profile/enums/delivery-mode.enum';
import { EngagementType } from '../../tutor-profile/enums/engagement-type.enum';
import { ServiceStatus } from '../enums/service-status.enum';
import { PricingModel } from '../enums/pricing-model.enum';
import { DifficultyLevel } from '../enums/difficulty-level.enum';
import { IncludedResource } from '../enums/included-resource.enum';
import { type ICancellationPolicy } from '../interfaces/cancellation-policy.interface';

@Entity('service_listings')
export class ServiceListing extends BaseEntity {
  @Column({ name: 'tutor_profile_id' })
  tutorProfileId: string;

  @ManyToOne(() => TutorProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tutor_profile_id' })
  tutorProfile: TutorProfile;

  @Column({ name: 'tutor_user_id' })
  tutorUserId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tutor_user_id' })
  tutorUser: User;

  @Column()
  title: string;

  @Column({ name: 'short_description' })
  shortDescription: string;

  @Column({ name: 'detailed_description', type: 'text' })
  detailedDescription: string;

  @Column()
  category: string;

  @Column({ nullable: true })
  subcategory: string;

  @Column({ type: 'text', array: true, default: [] })
  tags: string[];

  @Column({
    type: 'enum',
    enum: DifficultyLevel,
    default: DifficultyLevel.ALL_LEVELS,
  })
  difficulty: DifficultyLevel;

  @Column({ type: 'text', nullable: true })
  prerequisites: string;

  @Column({ type: 'enum', enum: PricingModel, name: 'pricing_model' })
  pricingModel: PricingModel;

  @Column({ type: 'numeric', precision: 18, scale: 2, default: 0 })
  price: string;

  @Column({ type: 'enum', enum: CurrencyCode })
  currency: CurrencyCode;

  @Column({ type: 'enum', enum: DeliveryMode, name: 'delivery_mode' })
  deliveryMode: DeliveryMode;

  @Column({ type: 'enum', enum: EngagementType, name: 'engagement_type' })
  engagementType: EngagementType;

  @Column({ default: 'UTC' })
  timezone: string;

  @Column({ name: 'min_students', type: 'int', default: 1 })
  minStudents: number;

  @Column({ name: 'max_students', type: 'int', default: 1 })
  maxStudents: number;

  @Column({ type: 'text', array: true, default: [] })
  languages: string[];

  @Column({
    type: 'enum',
    enum: IncludedResource,
    array: true,
    name: 'included_resources',
    default: [],
  })
  includedResources: IncludedResource[];

  @Column({ type: 'jsonb', name: 'cancellation_policy', nullable: true })
  cancellationPolicy: ICancellationPolicy;

  @Column({ type: 'enum', enum: ServiceStatus, default: ServiceStatus.DRAFT })
  status: ServiceStatus;
}
