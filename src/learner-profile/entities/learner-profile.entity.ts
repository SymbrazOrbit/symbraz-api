import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';

@Entity('learner_profiles')
export class LearnerProfile extends BaseEntity {
  @Column({ name: 'user_id', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    type: 'text',
    array: true,
    name: 'learning_interests',
    default: [],
  })
  learningInterests: string[];

  @Column({ type: 'text', name: 'learning_goals', nullable: true })
  learningGoals: string;

  // Placeholder refs until Community / Learning Marketplace modules exist.
  // Not FK-enforced yet, see README.
  @Column({ type: 'uuid', array: true, name: 'saved_tutor_ids', default: [] })
  savedTutorIds: string[];

  @Column({ type: 'uuid', array: true, name: 'community_ids', default: [] })
  communityIds: string[];

  @Column({
    type: 'uuid',
    array: true,
    name: 'completed_course_ids',
    default: [],
  })
  completedCourseIds: string[];
}
