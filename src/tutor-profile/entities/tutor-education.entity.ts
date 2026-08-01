import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { TutorProfile } from './tutor-profile.entity';

@Entity('tutor_education')
export class TutorEducation extends BaseEntity {
  @Column({ name: 'tutor_profile_id' })
  tutorProfileId: string;

  @ManyToOne(() => TutorProfile, (profile) => profile.education, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tutor_profile_id' })
  tutorProfile: TutorProfile;

  @Column()
  degree: string;

  @Column()
  institution: string;

  @Column({ name: 'graduation_date', type: 'date', nullable: true })
  graduationDate: Date;
}
