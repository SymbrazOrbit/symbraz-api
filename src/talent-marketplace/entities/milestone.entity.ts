import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Contract } from './contract.entity';
import { EscrowHold } from '../../wallet/entities/escrow-hold.entity';
import { MilestoneStatus } from '../enums/milestone-status.enum';

@Entity('milestones')
export class Milestone extends BaseEntity {
  @Column({ name: 'contract_id' })
  contractId: string;

  @ManyToOne(() => Contract, (c) => c.milestones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'contract_id' })
  contract: Contract;

  @Column() 
  title: string;
  @Column({ type: 'text' }) 
  description: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 }) 
  amount: string;

  @Column({ type: 'timestamptz', name: 'due_date', nullable: true }) 
  dueDate: Date;

  @Column({ type: 'enum', enum: MilestoneStatus, default: MilestoneStatus.PENDING })
  status: MilestoneStatus;

  @Column({ name: 'escrow_hold_id', nullable: true })
  escrowHoldId: string;

  @ManyToOne(() => EscrowHold, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'escrow_hold_id' })
  escrowHold: EscrowHold;

  @Column({ type: 'text', array: true, name: 'deliverable_urls', default: [] })
  deliverableUrls: string[];

  @Column({ type: 'timestamptz', name: 'submitted_at', nullable: true }) 
  submittedAt: Date;
  
  @Column({ type: 'timestamptz', name: 'approved_at', nullable: true }) 
  approvedAt: Date;
}