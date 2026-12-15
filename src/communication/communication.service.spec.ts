import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CommunicationService } from './communication.service';
import { ConversationProvider } from './providers/conversation.provider';
import { MessageProvider } from './providers/message.provider';
import { MeetingProvider } from './providers/meeting.provider';
import { Conversation } from './entities/conversation.entity';
import { ConversationType } from './enums/conversation-type.enum';
import { MessageType } from './enums/message-type.enum';
import { Meeting } from './entities/meeting.entity';
import { MeetingStatus } from './enums/meeting-status.enum';

describe('CommunicationService', () => {
  let service: CommunicationService;
  let conversationProvider: {
    createForEntity: jest.Mock;
    listForUser: jest.Mock;
    listConversationIdsForUser: jest.Mock;
    markRead: jest.Mock;
    isParticipant: jest.Mock;
  };
  let messageProvider: {
    send: jest.Mock;
    listByConversation: jest.Mock;
    findLatestByConversationIds: jest.Mock;
    countUnreadByConversationIds: jest.Mock;
  };
  let meetingProvider: {
    createForEntity: jest.Mock;
    findByRelatedEntity: jest.Mock;
  };

  const createdAt = new Date('2026-12-15T10:00:00.000Z');
  const lastReadAt = new Date('2026-12-15T10:05:00.000Z');

  beforeEach(async () => {
    conversationProvider = {
      createForEntity: jest.fn(),
      listForUser: jest.fn(),
      listConversationIdsForUser: jest.fn(),
      markRead: jest.fn(),
      isParticipant: jest.fn(),
    };
    messageProvider = {
      send: jest.fn(),
      listByConversation: jest.fn(),
      findLatestByConversationIds: jest.fn(),
      countUnreadByConversationIds: jest.fn(),
    };
    meetingProvider = {
      createForEntity: jest.fn(),
      findByRelatedEntity: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationService,
        { provide: ConversationProvider, useValue: conversationProvider },
        { provide: MessageProvider, useValue: messageProvider },
        { provide: MeetingProvider, useValue: meetingProvider },
      ],
    }).compile();

    service = module.get(CommunicationService);
  });

  describe('createWorkspaceForEntity', () => {
    it('uses CONTRACT for contract workspaces', async () => {
      const manager = {} as EntityManager;
      conversationProvider.createForEntity.mockResolvedValue({
        id: 'conversation-1',
      });
      meetingProvider.createForEntity.mockResolvedValue({
        id: 'meeting-1',
      });

      await service.createWorkspaceForEntity(
        'contract',
        'contract-1',
        ['user-1', 'user-2'],
        manager,
      );

      expect(conversationProvider.createForEntity).toHaveBeenCalledWith(
        ConversationType.CONTRACT,
        'contract',
        'contract-1',
        ['user-1', 'user-2'],
        manager,
      );
      expect(meetingProvider.createForEntity).toHaveBeenCalledWith(
        'conversation-1',
        'contract',
        'contract-1',
        manager,
      );
    });

    it('keeps BOOKING for booking workspaces', async () => {
      conversationProvider.createForEntity.mockResolvedValue({
        id: 'conversation-1',
      });
      meetingProvider.createForEntity.mockResolvedValue({
        id: 'meeting-1',
      });

      await service.createWorkspaceForEntity('booking', 'booking-1', [
        'user-1',
        'user-2',
      ]);

      expect(conversationProvider.createForEntity).toHaveBeenCalledWith(
        ConversationType.BOOKING,
        'booking',
        'booking-1',
        ['user-1', 'user-2'],
        undefined,
      );
    });
  });

  it('builds the paginated inbox with participants, last message and unread count', async () => {
    const conversation = {
      id: 'conversation-1',
      type: ConversationType.BOOKING,
      relatedEntityType: 'booking',
      relatedEntityId: 'booking-1',
      participants: [
        {
          userId: 'user-1',
          lastReadAt,
          user: { id: 'user-1', displayName: 'Me', photoUrl: null },
        },
        {
          userId: 'user-2',
          lastReadAt: null,
          user: {
            id: 'user-2',
            displayName: 'Tutor',
            photoUrl: 'https://example.com/tutor.png',
          },
        },
      ],
      createdAt,
      updatedAt: createdAt,
    } as unknown as Conversation;
    const lastMessage = {
      id: 'message-1',
      conversationId: 'conversation-1',
      senderId: 'user-2',
      type: MessageType.TEXT,
      content: 'See you soon',
      editedAt: null,
      deletedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
    conversationProvider.listForUser.mockResolvedValue({
      items: [conversation],
      total: 1,
      page: 1,
      limit: 20,
      pages: 1,
    });
    messageProvider.findLatestByConversationIds.mockResolvedValue(
      new Map([['conversation-1', lastMessage]]),
    );
    messageProvider.countUnreadByConversationIds.mockResolvedValue(
      new Map([['conversation-1', 3]]),
    );

    const result = await service.listMyConversations('user-1', {
      page: 1,
      limit: 20,
    });

    expect(conversationProvider.listForUser).toHaveBeenCalledWith(
      'user-1',
      1,
      20,
    );
    expect(messageProvider.findLatestByConversationIds).toHaveBeenCalledWith([
      'conversation-1',
    ]);
    expect(messageProvider.countUnreadByConversationIds).toHaveBeenCalledWith(
      'user-1',
      ['conversation-1'],
    );
    expect(result).toMatchObject({
      total: 1,
      page: 1,
      limit: 20,
      pages: 1,
    });
    expect(result.items[0]).toMatchObject({
      id: 'conversation-1',
      type: ConversationType.BOOKING,
      participants: [
        { id: 'user-1', displayName: 'Me', photoUrl: null },
        {
          id: 'user-2',
          displayName: 'Tutor',
          photoUrl: 'https://example.com/tutor.png',
        },
      ],
      lastMessage: {
        id: 'message-1',
        content: 'See you soon',
      },
      unreadCount: 3,
      lastReadAt,
    });
  });

  it('passes cursor pagination options through and maps messages', async () => {
    const message = {
      id: 'message-1',
      conversationId: 'conversation-1',
      senderId: 'user-1',
      type: MessageType.TEXT,
      content: 'hello',
      editedAt: null,
      deletedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
    messageProvider.listByConversation.mockResolvedValue({
      items: [message],
      nextCursor: 'message-1',
      hasMore: true,
    });

    const result = await service.listMessages('conversation-1', 'user-1', {
      before: 'message-2',
      limit: 10,
    });

    expect(messageProvider.listByConversation).toHaveBeenCalledWith(
      'conversation-1',
      'user-1',
      'message-2',
      10,
    );
    expect(result).toMatchObject({
      items: [{ id: 'message-1', content: 'hello' }],
      nextCursor: 'message-1',
      hasMore: true,
    });
  });

  it('allows only meeting participants to look up a meeting by entity', async () => {
    const meeting = {
      id: 'meeting-1',
      conversationId: 'conversation-1',
      status: MeetingStatus.SCHEDULED,
    } as Meeting;
    meetingProvider.findByRelatedEntity.mockResolvedValue(meeting);
    conversationProvider.isParticipant.mockResolvedValue(false);

    await expect(
      service.getMeetingForEntity('booking', 'booking-1', 'stranger'),
    ).rejects.toThrow(ForbiddenException);

    conversationProvider.isParticipant.mockResolvedValue(true);
    await expect(
      service.getMeetingForEntity('booking', 'booking-1', 'user-1'),
    ).resolves.toBe(meeting);
  });

  it('returns the updated lastReadAt when marking a conversation read', async () => {
    conversationProvider.markRead.mockResolvedValue(lastReadAt);

    await expect(
      service.markConversationRead('conversation-1', 'user-1'),
    ).resolves.toEqual({ read: true, lastReadAt });
  });
});
