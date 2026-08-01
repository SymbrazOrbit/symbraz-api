import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { PermissionVerb } from '../../common/enums/permission-verb.enum';
import { OrganizationMemberRole } from '../enums/organization-member-role.enum';
import { OrganizationMemberStatus } from '../enums/organization-member-status.enum';
import { Organization } from './organization.entity';

@Entity('organization_members')
export class OrganizationMember extends BaseEntity {
  @Column({ name: 'organization_id' })
  organizationId: string;

  @ManyToOne(() => Organization, (organization) => organization.members, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    type: 'enum',
    enum: OrganizationMemberRole,
    default: OrganizationMemberRole.MEMBER,
  })
  role: OrganizationMemberRole;

  @Column({
    type: 'enum',
    enum: PermissionVerb,
    array: true,
    default: [],
  })
  permissions: PermissionVerb[];

  @Column({
    type: 'enum',
    enum: OrganizationMemberStatus,
    default: OrganizationMemberStatus.INVITED,
  })
  status: OrganizationMemberStatus;

  @Column({ name: 'invited_by', nullable: true })
  invitedBy: string;

  @Column({ name: 'joined_at', type: 'timestamptz', nullable: true })
  joinedAt: Date;
}
