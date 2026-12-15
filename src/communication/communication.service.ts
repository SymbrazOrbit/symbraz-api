import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ConversationProvider } from './providers/conversation.provider';
import { MessageProvider } from './providers/message.provider';
import { MeetingProvider } from './providers/meeting.provider';
import { ConversationType } from './enums/conversation-type.enum';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Meeting } from './entities/meeting.entity';
import { MarkConversationReadResponseDto } from './dtos/mark-conversation-read-response.dto';

@Injectable()
export class CommunicationService {
  constructor(
    private readonly conversationProvider: ConversationProvider,
    private readonly messageProvider: MessageProvider,
    private readonly meetingProvider: MeetingProvider,
  ) {}

  /** Called by other modules (e.g. Learning Marketplace on booking creation). */
  async createWorkspaceForEntity(
    relatedEntityType: string,
    relatedEntityId: string,
    participantUserIds: string[],
    manager?: EntityManager,
  ): Promise<{ conversation: Conversation; meeting: Meeting }> {
    const conversation = await this.conversationProvider.createForEntity(
      ConversationType.BOOKING,
      relatedEntityType,
      relatedEntityId,
      participantUserIds,
      manager,
    );

    const meeting = await this.meetingProvider.createForEntity(
      conversation.id,
      relatedEntityType,
      relatedEntityId,
      manager,
    );

    return { conversation, meeting };
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    content: string,
  ): Promise<Message> {
    return this.messageProvider.send(conversationId, senderId, content);
  }

  async listMessages(
    conversationId: string,
    userId: string,
  ): Promise<Message[]> {
    return this.messageProvider.listByConversation(conversationId, userId);
  }

  async listMyConversations(userId: string): Promise<Conversation[]> {
    return this.conversationProvider.listForUser(userId);
  }

  async markConversationRead(
    conversationId: string,
    userId: string,
  ): Promise<MarkConversationReadResponseDto> {
    await this.conversationProvider.markRead(conversationId, userId);
    return { read: true };
  }

  async startMeeting(meetingId: string, userId: string): Promise<Meeting> {
    return this.meetingProvider.start(meetingId, userId);
  }

  async endMeeting(meetingId: string, userId: string): Promise<Meeting> {
    return this.meetingProvider.end(meetingId, userId);
  }

  async getMeetingForEntity(
    relatedEntityType: string,
    relatedEntityId: string,
  ): Promise<Meeting> {
    return this.meetingProvider.findByRelatedEntity(
      relatedEntityType,
      relatedEntityId,
    );
  }

  async isParticipant(
    conversationId: string,
    userId: string,
  ): Promise<boolean> {
    return this.conversationProvider.isParticipant(conversationId, userId);
  }
}
