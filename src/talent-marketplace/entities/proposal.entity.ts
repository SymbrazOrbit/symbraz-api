import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Opportunity } from './opportunity.entity';
import { User } from '../../user/user.entity';
import { ProposalStatus } from '../enums/proposal-status.enum';
import { IProposedMilestone } from '../interfaces/proposed-milestone.interface';

@Entity('proposals')
@Index(
  'UQ_proposals_active_expert_opportunity',
  ['opportunityId', 'expertUserId'],
  {
    unique: true,
    where: `"status" <> 'withdrawn'`,
  },
)
export class Proposal extends BaseEntity {
  @Column({ name: 'opportunity_id' })
  opportunityId: string;

  @ManyToOne(() => Opportunity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'opportunity_id' })
  opportunity: Opportunity;

  @Column({ name: 'expert_user_id' })
  expertUserId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'expert_user_id' })
  expertUser: User;

  @Column({ type: 'text', name: 'cover_letter' })
  coverLetter: string;

  @Column({ type: 'text', name: 'technical_approach' })
  technicalApproach: string;

  @Column({ nullable: true })
  timeline: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  budget: string;

  @Column({ type: 'jsonb', name: 'proposed_milestones', default: [] })
  proposedMilestones: IProposedMilestone[];

  @Column({ type: 'text', array: true, name: 'portfolio_refs', default: [] })
  portfolioRefs: string[];

  @Column({
    type: 'enum',
    enum: ProposalStatus,
    default: ProposalStatus.SUBMITTED,
  })
  status: ProposalStatus;
}
