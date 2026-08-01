import { Column, Entity, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { Organization } from '../../organization/entities/organization.entity';
import { AccountType } from '../../common/enums/account-type.enum';

@Entity('employer_profiles')
export class EmployerProfile extends BaseEntity {
  @Column({ name: 'user_id', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    type: 'enum',
    enum: AccountType,
    name: 'account_type',
    default: AccountType.INDIVIDUAL,
  })
  accountType: AccountType;

  // Set only when accountType is ORGANIZATION. Org-specific fields (logo,
  // banner, industry, size, HQ, branches, verification) already live on
  // Organization, not duplicated here.
  @Column({ name: 'organization_id', nullable: true })
  organizationId: string;

  @ManyToOne(() => Organization, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @Column({ type: 'text', array: true, name: 'hiring_interests', default: [] })
  hiringInterests: string[];

  @Column({ type: 'jsonb', name: 'event_history', default: [] })
  eventHistory: string[];
}
