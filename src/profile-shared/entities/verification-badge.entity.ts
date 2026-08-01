import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { VerificationBadgeType } from '../../common/enums/verification-badge-type.enum';

@Entity('verification_badges')
@Index(['userId', 'badgeType'], { unique: true })
export class VerificationBadge extends BaseEntity {
  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'enum', enum: VerificationBadgeType, name: 'badge_type' })
  badgeType: VerificationBadgeType;

  @Column({ name: 'awarded_at', type: 'timestamptz' })
  awardedAt: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;
}
