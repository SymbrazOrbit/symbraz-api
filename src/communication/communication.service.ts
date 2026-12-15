import { ForbiddenException, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ConversationProvider } from './providers/conversation.provider';
import { MessageProvider } from './providers/message.provider';
import { MeetingProvider } from './providers/meeting.provider';
import { ConversationType } from './enums/conversation-type.enum';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Meeting } from './entities/meeting.entity';
import { MarkConversationReadResponseDto } from './dtos/mark-conversation-read-response.dto';
import { MessageResponseDto } from './dtos/message-response.dto';
import { ConversationInboxItemDto } from './dtos/conversation-inbox-item.dto';
import { ListConversationsQueryDto } from './dtos/list-conversations-query.dto';
import { ListMessagesQueryDto } from './dtos/list-messages-query.dto';
import { UserSummaryDto } from '../common/dtos/user-summary.dto';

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
    const conversationType =
      relatedEntityType === 'contract'
        ? ConversationType.CONTRACT
        : ConversationType.BOOKING;

    const conversation = await this.conversationProvider.createForEntity(
      conversationType,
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
  ): Promise<MessageResponseDto> {
    const message = await this.messageProvider.send(
      conversationId,
      senderId,
      content,
    );
    return MessageResponseDto.fromEntity(message);
  }

  async listMessages(
    conversationId: string,
    userId: string,
    query: ListMessagesQueryDto = {},
  ): Promise<{
    items: MessageResponseDto[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    const page = await this.messageProvider.listByConversation(
      conversationId,
      userId,
      query.before,
      query.limit ?? 50,
    );

    return {
      items: page.items.map((message) =>
        MessageResponseDto.fromEntity(message),
      ),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    };
  }

  async listMyConversations(
    userId: string,
    query: ListConversationsQueryDto = {},
  ): Promise<{
    items: ConversationInboxItemDto[];
    total: number;
    page: number;
    limit: number;
    pages: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const conversations = await this.conversationProvider.listForUser(
      userId,
      page,
      limit,
    );
    const conversationIds = conversations.items.map(
      (conversation) => conversation.id,
    );
    const [lastMessages, unreadCounts] = await Promise.all([
      this.messageProvider.findLatestByConversationIds(conversationIds),
      this.messageProvider.countUnreadByConversationIds(
        userId,
        conversationIds,
      ),
    ]);

    return {
      ...conversations,
      items: conversations.items.map((conversation) =>
        this.toInboxItem(
          conversation,
          userId,
          lastMessages.get(conversation.id),
          unreadCounts.get(conversation.id) ?? 0,
        ),
      ),
    };
  }

  async listConversationIdsForUser(userId: string): Promise<string[]> {
    return this.conversationProvider.listConversationIdsForUser(userId);
  }

  async markConversationRead(
    conversationId: string,
    userId: string,
  ): Promise<MarkConversationReadResponseDto> {
    const lastReadAt = await this.conversationProvider.markRead(
      conversationId,
      userId,
    );
    return { read: true, lastReadAt };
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
    userId: string,
  ): Promise<Meeting> {
    const meeting = await this.meetingProvider.findByRelatedEntity(
      relatedEntityType,
      relatedEntityId,
    );
    const isParticipant = await this.isParticipant(
      meeting.conversationId,
      userId,
    );

    if (!isParticipant) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }

    return meeting;
  }

  async isParticipant(
    conversationId: string,
    userId: string,
  ): Promise<boolean> {
    return this.conversationProvider.isParticipant(conversationId, userId);
  }

  private toInboxItem(
    conversation: Conversation,
    userId: string,
    lastMessage: Message | undefined,
    unreadCount: number,
  ): ConversationInboxItemDto {
    const ownParticipant = conversation.participants?.find(
      (participant) => participant.userId === userId,
    );
    const item = new ConversationInboxItemDto();
    item.id = conversation.id;
    item.type = conversation.type;
    item.relatedEntityType = conversation.relatedEntityType ?? null;
    item.relatedEntityId = conversation.relatedEntityId ?? null;
    item.participants = (conversation.participants ?? [])
      .filter((participant) => !!participant.user)
      .map((participant) => UserSummaryDto.fromUser(participant.user));
    item.lastMessage = lastMessage
      ? MessageResponseDto.fromEntity(lastMessage)
      : null;
    item.unreadCount = unreadCount;
    item.lastReadAt = ownParticipant?.lastReadAt ?? null;
    item.createdAt = conversation.createdAt;
    item.updatedAt = conversation.updatedAt;
    return item;
  }
}
