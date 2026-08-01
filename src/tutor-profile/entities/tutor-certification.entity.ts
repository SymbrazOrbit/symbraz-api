import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { TutorProfile } from './tutor-profile.entity';

@Entity('tutor_certifications')
export class TutorCertification extends BaseEntity {
  @Column({ name: 'tutor_profile_id' })
  tutorProfileId: string;

  @ManyToOne(() => TutorProfile, (profile) => profile.certifications, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tutor_profile_id' })
  tutorProfile: TutorProfile;

  @Column()
  name: string;

  @Column()
  issuer: string;

  @Column({ name: 'credential_id', nullable: true })
  credentialId: string;

  @Column({ name: 'expiry_date', type: 'date', nullable: true })
  expiryDate: Date;
}
