import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../user/user.entity';
import { CurrencyCode } from '../../wallet/enums/currency-code.enum';
import { OpportunityType } from '../enums/opportunity-type.enum';
import { OpportunityStatus } from '../enums/opportunity-status.enum';
import { RemoteType } from '../enums/remote-type.enum';
import { IpOwnershipOption } from '../enums/ip-ownership-option.enum';

@Entity('opportunities')
export class Opportunity extends BaseEntity {
  @Column({ name: 'employer_user_id' })
  employerUserId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employer_user_id' })
  employerUser: User;

  @Column({ type: 'enum', enum: OpportunityType })
  type: OpportunityType;

  @Column() title: 
  string;

  @Column({ type: 'text' }) 
  description: string;

  @Column({ type: 'text', nullable: true }) 
  objectives: string;

  @Column({ type: 'text', array: true, name: 'required_skills', default: [] })
  requiredSkills: string[];

  @Column({ nullable: true }) 
  industry: string;

  @Column({
    type: 'numeric',
    precision: 18,
    scale: 2,
    name: 'budget_min',
    nullable: true,
  })
  budgetMin: string;

  @Column({
    type: 'numeric',
    precision: 18,
    scale: 2,
    name: 'budget_max',
    nullable: true,
  })
  budgetMax: string;

  @Column({ type: 'enum', enum: CurrencyCode }) 
  currency: CurrencyCode;

  @Column({ nullable: true }) 
  timeline: string;

  @Column({ nullable: true }) 
  location: string;

  @Column({ type: 'enum', enum: RemoteType, name: 'remote_type' })
  remoteType: RemoteType;

  @Column({ name: 'experience_requirement', nullable: true })
  experienceRequirement: string;

  @Column({ name: 'education_requirement', nullable: true })
  educationRequirement: string;

  @Column({
    type: 'text',
    array: true,
    name: 'language_requirements',
    default: [],
  })
  languageRequirements: string[];

  @Column({ type: 'timestamptz', nullable: true }) 
  deadline: Date;

  @Column({ type: 'text', nullable: true, name: 'evaluation_criteria' })
  evaluationCriteria: string;

  @Column({ type: 'int', name: 'number_of_experts_needed', default: 1 })
  numberOfExpertsNeeded: number;

  @Column({
    type: 'enum',
    enum: IpOwnershipOption,
    name: 'ip_ownership_option',
  })
  ipOwnershipOption: IpOwnershipOption;

  @Column({
    type: 'enum',
    enum: OpportunityStatus,
    default: OpportunityStatus.DRAFT,
  })
  status: OpportunityStatus;
}
