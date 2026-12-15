import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { MessageProvider } from './message.provider';
import { ConversationProvider } from './conversation.provider';
import { Message } from '../entities/message.entity';
import { MAX_MESSAGE_LENGTH } from '../constants/message.constants';

describe('MessageProvider', () => {
  let provider: MessageProvider;
  let messageRepository: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let conversationProvider: { isParticipant: jest.Mock };

  const createdAt = new Date('2026-12-15T10:00:00.000Z');

  beforeEach(() => {
    messageRepository = {
      create: jest.fn((data: Partial<Message>) => data),
      save: jest.fn((message: Message) =>
        Promise.resolve({ id: 'message-1', ...message }),
      ),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    conversationProvider = { isParticipant: jest.fn() };
    provider = new MessageProvider(
      messageRepository as unknown as Repository<Message>,
      conversationProvider as unknown as ConversationProvider,
    );
  });

  describe('send', () => {
    it('trims content before saving', async () => {
      conversationProvider.isParticipant.mockResolvedValue(true);

      const result = await provider.send(
        'conversation-1',
        'user-1',
        '  hello  ',
      );

      expect(messageRepository.create).toHaveBeenCalledWith({
        conversationId: 'conversation-1',
        senderId: 'user-1',
        content: 'hello',
      });
      expect(result.content).toBe('hello');
    });

    it('rejects empty and overly long content', async () => {
      conversationProvider.isParticipant.mockResolvedValue(true);

      await expect(
        provider.send('conversation-1', 'user-1', '   '),
      ).rejects.toThrow(BadRequestException);
      await expect(
        provider.send(
          'conversation-1',
          'user-1',
          'a'.repeat(MAX_MESSAGE_LENGTH + 1),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(messageRepository.save).not.toHaveBeenCalled();
    });

    it('rejects non-participants', async () => {
      conversationProvider.isParticipant.mockResolvedValue(false);

      await expect(
        provider.send('conversation-1', 'stranger', 'hello'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('listByConversation', () => {
    function mockQueryBuilder(rows: Message[]) {
      const query = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(rows),
      };
      messageRepository.createQueryBuilder.mockReturnValue(query);
      return query;
    }

    function message(id: string): Message {
      return {
        id,
        conversationId: 'conversation-1',
        senderId: 'user-1',
        content: id,
        type: 'text',
        editedAt: null,
        deletedAt: null,
        createdAt,
        updatedAt: createdAt,
      } as unknown as Message;
    }

    it('returns newest-first cursor page with hasMore and nextCursor', async () => {
      conversationProvider.isParticipant.mockResolvedValue(true);
      const query = mockQueryBuilder([
        message('message-3'),
        message('message-2'),
        message('message-1'),
      ]);

      const result = await provider.listByConversation(
        'conversation-1',
        'user-1',
        undefined,
        2,
      );

      expect(query.take).toHaveBeenCalledWith(3);
      expect(result).toMatchObject({
        hasMore: true,
        nextCursor: 'message-2',
      });
      expect(result.items.map((item) => item.id)).toEqual([
        'message-3',
        'message-2',
      ]);
    });

    it('applies the before cursor from the stored message', async () => {
      conversationProvider.isParticipant.mockResolvedValue(true);
      const cursor = message('message-3');
      messageRepository.findOne.mockResolvedValue(cursor);
      const query = mockQueryBuilder([message('message-2')]);

      const result = await provider.listByConversation(
        'conversation-1',
        'user-1',
        'message-3',
        50,
      );

      expect(messageRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'message-3', conversationId: 'conversation-1' },
      });
      expect(query.andWhere).toHaveBeenLastCalledWith(
        expect.stringContaining('message.createdAt < :cursorCreatedAt'),
        {
          cursorCreatedAt: cursor.createdAt,
          cursorId: cursor.id,
        },
      );
      expect(result).toMatchObject({
        hasMore: false,
        nextCursor: null,
      });
    });

    it('rejects an invalid before cursor', async () => {
      conversationProvider.isParticipant.mockResolvedValue(true);
      messageRepository.findOne.mockResolvedValue(null);

      await expect(
        provider.listByConversation(
          'conversation-1',
          'user-1',
          'unknown-message',
          50,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
