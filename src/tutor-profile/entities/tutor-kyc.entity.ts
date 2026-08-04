import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { TutorKycDocumentType } from '../enums/tutor-kyc-document-type.enum';
import { TutorKycStatus } from '../enums/tutor-kyc-status.enum';
import { TutorProfile } from './tutor-profile.entity';

@Entity('tutor_kyc_documents')
export class TutorKyc extends BaseEntity {
  @Column({ name: 'tutor_profile_id' })
  tutorProfileId: string;

  @ManyToOne(() => TutorProfile, (profile) => profile.kycDocuments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tutor_profile_id' })
  tutorProfile: TutorProfile;

  @Column({
    type: 'enum',
    enum: TutorKycDocumentType,
    name: 'document_type',
  })
  documentType: TutorKycDocumentType;

  @Column({ name: 'document_url' })
  documentUrl: string;

  @Column({
    type: 'enum',
    enum: TutorKycStatus,
    default: TutorKycStatus.PENDING,
  })
  status: TutorKycStatus;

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
