import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { TutorProfile } from './tutor-profile.entity';
import { PortfolioItemType } from '../enums/portfolio-item-type.enum';

@Entity('tutor_portfolio_items')
export class TutorPortfolioItem extends BaseEntity {
  @Column({ name: 'tutor_profile_id' })
  tutorProfileId: string;

  @ManyToOne(() => TutorProfile, (profile) => profile.portfolioItems, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tutor_profile_id' })
  tutorProfile: TutorProfile;

  @Column({ type: 'enum', enum: PortfolioItemType })
  type: PortfolioItemType;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column()
  url: string;

  @Column({ default: false })
  verified: boolean;
}
