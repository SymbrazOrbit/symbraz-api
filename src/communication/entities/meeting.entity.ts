import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Conversation } from './conversation.entity';
import { MeetingStatus } from '../enums/meeting-status.enum';

@Entity('meetings')
export class Meeting extends BaseEntity {
  @Column({ name: 'conversation_id' })
  conversationId: string;

  @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation: Conversation;

  // Same loose-ref pattern, points at a Booking for now.
  @Column({ name: 'related_entity_type' })
  relatedEntityType: string;

  @Column({ name: 'related_entity_id' })
  relatedEntityId: string;

  @Column({ type: 'enum', enum: MeetingStatus, default: MeetingStatus.SCHEDULED })
  status: MeetingStatus;

  // Placeholder only, no real WebRTC/media-server room exists behind this.
  @Column({ name: 'room_reference', nullable: true })
  roomReference: string;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt: Date;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt: Date;
}