import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { TutorProfile } from './tutor-profile.entity';

@Entity('tutor_work_experience')
export class TutorWorkExperience extends BaseEntity {
  @Column({ name: 'tutor_profile_id' })
  tutorProfileId: string;

  @ManyToOne(() => TutorProfile, (profile) => profile.workExperience, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tutor_profile_id' })
  tutorProfile: TutorProfile;

  @Column()
  employer: string;

  @Column()
  role: string;

  @Column({ name: 'start_date', type: 'date' })
  startDate: Date;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: Date;

  @Column({ type: 'text', nullable: true })
  responsibilities: string;
}
