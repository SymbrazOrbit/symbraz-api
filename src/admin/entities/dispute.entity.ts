import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { DisputeCategory } from '../enums/dispute-category.enum';
import { DisputeStatus } from '../enums/dispute-status.enum';
import { DisputeResolution } from '../enums/dispute-resolution.enum';

@Entity('disputes')
export class Dispute extends BaseEntity {
  @Column({ name: 'raised_by_user_id' })
  raisedByUserId: string;

  @Column({ type: 'enum', enum: DisputeCategory })
  category: DisputeCategory;

  @Column({ name: 'related_entity_type' })
  relatedEntityType: string;

  @Column({ name: 'related_entity_id' })
  relatedEntityId: string;

  @Column({ name: 'escrow_hold_id', nullable: true })
  escrowHoldId: string;

  @Column({ type: 'text' })
  evidence: string;

  @Column({ type: 'enum', enum: DisputeStatus, default: DisputeStatus.OPEN })
  status: DisputeStatus;

  @Column({ name: 'assigned_admin_id', nullable: true })
  assignedAdminId: string;

  @Column({ type: 'enum', enum: DisputeResolution, nullable: true })
  resolution: DisputeResolution;

  @Column({ type: 'text', name: 'decision_notes', nullable: true })
  decisionNotes: string;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date;
}
