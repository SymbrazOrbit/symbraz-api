import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { AdminRole } from '../enums/admin-role.enum';

@Entity('admin_assignments')
@Index(['userId', 'role'], { unique: true })
export class AdminAssignment extends BaseEntity {
  @Column({ name: 'user_id' }) 
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'enum', enum: AdminRole }) 
  role: AdminRole;

  @Column({ name: 'assigned_by' }) 
  assignedBy: string;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;
}
