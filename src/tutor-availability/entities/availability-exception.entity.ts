import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TutorProfile } from '../../tutor-profile/entities/tutor-profile.entity';

export enum AvailabilityExceptionType {
  UNAVAILABLE = 'unavailable',
  CUSTOM_HOURS = 'custom_hours',
}

@Entity('availability_exceptions')
@Index(['tutorProfileId', 'date'])
export class AvailabilityException {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tutor_profile_id' })
  tutorProfileId: string;

  @ManyToOne(() => TutorProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tutor_profile_id' })
  tutorProfile: TutorProfile;

  @Column({ type: 'date' })
  date: string;

  @Column({
    type: 'enum',
    enum: AvailabilityExceptionType,
    default: AvailabilityExceptionType.UNAVAILABLE,
  })
  type: AvailabilityExceptionType;

  @Column({ name: 'start_time', type: 'varchar', length: 5, nullable: true })
  startTime: string | null;

  @Column({ name: 'end_time', type: 'varchar', length: 5, nullable: true })
  endTime: string | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
