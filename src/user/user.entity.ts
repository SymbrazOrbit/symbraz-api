import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { UserStatus } from '../common/enums/user-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { TwoFactorMethod } from '../common/enums/two-factor-method.enum';
import { type ISocialLinks } from './interfaces/social-links.interface';

@Entity('users')
export class User extends BaseEntity {
  @Column({ name: 'first_name' })
  firstName: string;

  @Column({ name: 'last_name' })
  lastName: string;

  @Column({ name: 'display_name' })
  displayName: string;

  @Column({ unique: true })
  email: string;

  @Column({ unique: true, nullable: true })
  phone: string;

  @Column({ name: 'password_hash' })
  passwordHash: string;

  @Column({ nullable: true })
  country: string;

  @Column({ nullable: true })
  state: string;

  @Column({ nullable: true })
  city: string;

  @Column({ nullable: true })
  timezone: string;

  @Column({ name: 'preferred_language', nullable: true })
  preferredLanguage: string;

  @Column({ name: 'photo_url', nullable: true })
  photoUrl: string;

  @Column({ type: 'text', nullable: true })
  bio: string;

  @Column({ nullable: true })
  website: string;

  @Column({ type: 'jsonb', name: 'social_links', nullable: true })
  socialLinks: ISocialLinks;

  @Column({ nullable: true })
  headline: string;

  @Column({
    type: 'enum',
    enum: AccountType,
    name: 'account_type',
    default: AccountType.INDIVIDUAL,
  })
  accountType: AccountType;

  @Column({
    type: 'enum',
    enum: UserStatus,
    default: UserStatus.PENDING_VERIFICATION,
  })
  status: UserStatus;

  @Column({
    type: 'enum',
    enum: UserRole,
    array: true,
    default: [],
  })
  roles: UserRole[];

  @Column({
    type: 'enum',
    enum: UserRole,
    name: 'primary_role',
    nullable: true,
  })
  primaryRole: UserRole | null;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date;

  @Column({ name: 'phone_verified_at', type: 'timestamptz', nullable: true })
  phoneVerifiedAt: Date;

  @Column({ name: 'two_factor_enabled', default: false })
  twoFactorEnabled: boolean;

  @Column({
    type: 'enum',
    enum: TwoFactorMethod,
    name: 'two_factor_method',
    nullable: true,
  })
  twoFactorMethod: TwoFactorMethod;
}
