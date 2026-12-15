import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Opportunity } from './opportunity.entity';
import { Proposal } from './proposal.entity';
import { User } from '../../user/user.entity';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { ContractStatus } from '../enums/contract-status.enum';
import { IpOwnershipOption } from '../enums/ip-ownership-option.enum';
import { Milestone } from './milestone.entity';

@Entity('contracts')
export class Contract extends BaseEntity {
  @Column({ name: 'opportunity_id' })
  opportunityId: string;

  @ManyToOne(() => Opportunity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'opportunity_id' })
  opportunity: Opportunity;

  @Column({ name: 'proposal_id' })
  proposalId: string;

  @ManyToOne(() => Proposal, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'proposal_id' })
  proposal: Proposal;

  @Column({ name: 'employer_user_id' })
  employerUserId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employer_user_id' })
  employerUser: User;

  @Column({ name: 'expert_user_id' })
  expertUserId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'expert_user_id' })
  expertUser: User;

  @Column({ type: 'text' })
  scope: string;

  @Column({ type: 'enum', enum: IpOwnershipOption, name: 'ip_ownership' })
  ipOwnership: IpOwnershipOption;

  @Column({ type: 'enum', enum: CurrencyCode })
  currency: CurrencyCode;

  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'total_amount' })
  totalAmount: string;

  @Column({
    type: 'enum',
    enum: ContractStatus,
    default: ContractStatus.ACTIVE,
  })
  status: ContractStatus;

  @Column({ type: 'timestamptz', name: 'completed_at', nullable: true })
  completedAt: Date;

  @Column({ type: 'timestamptz', name: 'terminated_at', nullable: true })
  terminatedAt: Date;

  @ApiProperty({ type: () => [Milestone] })
  @OneToMany(() => Milestone, (m) => m.contract)
  milestones: Milestone[];
}
