import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { OrganizationSize } from '../enums/organization-size.enum';
import { OrganizationVerificationStatus } from '../enums/organization-verification-status.enum';
import { IBranch } from '../interfaces/branch.interface';
import { OrganizationMember } from './organization-member.entity';
import { OrganizationVerification } from './organization-verification.entity';

@Entity('organizations')
export class Organization extends BaseEntity {
  @Column()
  name: string;

  @Column({ unique: true })
  slug: string;

  @Column({ name: 'logo_url', nullable: true })
  logoUrl: string;

  @Column({ name: 'banner_url', nullable: true })
  bannerUrl: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ nullable: true })
  industry: string;

  @Column({ type: 'enum', enum: OrganizationSize, nullable: true })
  size: OrganizationSize;

  @Column({ nullable: true })
  website: string;

  @Column({ name: 'hq_country', nullable: true })
  hqCountry: string;

  @Column({ name: 'hq_state', nullable: true })
  hqState: string;

  @Column({ name: 'hq_city', nullable: true })
  hqCity: string;

  @Column({ name: 'hq_address', nullable: true })
  hqAddress: string;

  @Column({ type: 'jsonb', default: [] })
  branches: IBranch[];

  @Column({ name: 'business_registration_number', nullable: true })
  businessRegistrationNumber: string;

  @Column({ name: 'tax_id', nullable: true })
  taxId: string;

  @Column({
    type: 'enum',
    enum: OrganizationVerificationStatus,
    name: 'verification_status',
    default: OrganizationVerificationStatus.PENDING,
  })
  verificationStatus: OrganizationVerificationStatus;

  @Column({ name: 'owner_id' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @OneToMany(() => OrganizationMember, (member) => member.organization)
  members: OrganizationMember[];

  @OneToMany(
    () => OrganizationVerification,
    (verification) => verification.organization,
  )
  verifications: OrganizationVerification[];
}
