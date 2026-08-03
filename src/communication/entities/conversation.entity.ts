import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { ConversationType } from '../enums/conversation-type.enum';
import { ConversationParticipant } from './conversation-participant.entity';

@Entity('conversations')
export class Conversation extends BaseEntity {
  @Column({ type: 'enum', enum: ConversationType })
  type: ConversationType;

  // Loose ref, same pattern as EscrowHold, points at a Booking today,
  // will point at Talent Marketplace projects later.
  @Column({ name: 'related_entity_type', nullable: true })
  relatedEntityType: string;

  @Column({ name: 'related_entity_id', nullable: true })
  relatedEntityId: string;

  @OneToMany(() => ConversationParticipant, (p) => p.conversation)
  participants: ConversationParticipant[];
}