import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { OrganizationDocumentType } from '../enums/organization-document-type.enum';
import { OrganizationVerificationStatus } from '../enums/organization-verification-status.enum';
import { Organization } from './organization.entity';

@Entity('organization_verifications')
export class OrganizationVerification extends BaseEntity {
  @Column({ name: 'organization_id' })
  organizationId: string;

  @ManyToOne(() => Organization, (organization) => organization.verifications, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @Column({
    type: 'enum',
    enum: OrganizationDocumentType,
    name: 'document_type',
  })
  documentType: OrganizationDocumentType;

  @Column({ name: 'document_url' })
  documentUrl: string;

  @Column({
    type: 'enum',
    enum: OrganizationVerificationStatus,
    default: OrganizationVerificationStatus.PENDING,
  })
  status: OrganizationVerificationStatus;

  @Column({ name: 'reviewed_by', nullable: true })
  reviewedBy: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'reviewed_by' })
  reviewer: User;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason: string;

  @Column({ name: 'submitted_at', type: 'timestamptz' })
  submittedAt: Date;
}
