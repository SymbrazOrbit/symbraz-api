import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { VisibilityLevel } from '../../common/enums/visibility-level.enum';

@Entity('profile_visibility_settings')
export class ProfileVisibilitySetting extends BaseEntity {
  @Column({ name: 'user_id', unique: true })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    type: 'enum',
    enum: VisibilityLevel,
    name: 'profile_visibility',
    default: VisibilityLevel.PUBLIC,
  })
  profileVisibility: VisibilityLevel;

  @Column({
    type: 'enum',
    enum: VisibilityLevel,
    name: 'portfolio_visibility',
    default: VisibilityLevel.PUBLIC,
  })
  portfolioVisibility: VisibilityLevel;

  @Column({
    type: 'enum',
    enum: VisibilityLevel,
    name: 'contact_info_visibility',
    default: VisibilityLevel.REGISTERED_USERS,
  })
  contactInfoVisibility: VisibilityLevel;

  @Column({
    type: 'enum',
    enum: VisibilityLevel,
    name: 'calendar_visibility',
    default: VisibilityLevel.REGISTERED_USERS,
  })
  calendarVisibility: VisibilityLevel;

  @Column({
    type: 'enum',
    enum: VisibilityLevel,
    name: 'reviews_visibility',
    default: VisibilityLevel.PUBLIC,
  })
  reviewsVisibility: VisibilityLevel;

  @Column({
    type: 'enum',
    enum: VisibilityLevel,
    name: 'online_status_visibility',
    default: VisibilityLevel.REGISTERED_USERS,
  })
  onlineStatusVisibility: VisibilityLevel;
}
