import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message } from '../entities/message.entity';
import { ConversationParticipant } from '../entities/conversation-participant.entity';
import { ConversationProvider } from './conversation.provider';
import { MAX_MESSAGE_LENGTH } from '../constants/message.constants';

export interface MessageCursorPage {
  items: Message[];
  nextCursor: string | null;
  hasMore: boolean;
}

@Injectable()
export class MessageProvider {
  constructor(
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    private readonly conversationProvider: ConversationProvider,
  ) {}

  async send(
    conversationId: string,
    senderId: string,
    content: string,
  ): Promise<Message> {
    const isParticipant = await this.conversationProvider.isParticipant(
      conversationId,
      senderId,
    );

    if (!isParticipant) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }

    const normalizedContent = typeof content === 'string' ? content.trim() : '';

    if (!normalizedContent) {
      throw new BadRequestException('Message content cannot be empty');
    }

    if (normalizedContent.length > MAX_MESSAGE_LENGTH) {
      throw new BadRequestException(
        `Message content cannot exceed ${MAX_MESSAGE_LENGTH} characters`,
      );
    }

    const message = this.messageRepository.create({
      conversationId,
      senderId,
      content: normalizedContent,
    });

    return this.messageRepository.save(message);
  }

  async listByConversation(
    conversationId: string,
    userId: string,
    before?: string,
    limit = 50,
  ): Promise<MessageCursorPage> {
    const isParticipant = await this.conversationProvider.isParticipant(
      conversationId,
      userId,
    );

    if (!isParticipant) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }

    let cursor: Message | null = null;

    if (before) {
      cursor = await this.messageRepository.findOne({
        where: { id: before, conversationId },
      });

      if (!cursor) {
        throw new BadRequestException('Invalid message cursor');
      }
    }

    const query = this.messageRepository
      .createQueryBuilder('message')
      .where('message.conversationId = :conversationId', { conversationId })
      .andWhere('message.deletedAt IS NULL')
      .orderBy('message.createdAt', 'DESC')
      .addOrderBy('message.id', 'DESC')
      .take(limit + 1);

    if (cursor) {
      query.andWhere(
        '(message.createdAt < :cursorCreatedAt OR (message.createdAt = :cursorCreatedAt AND message.id < :cursorId))',
        {
          cursorCreatedAt: cursor.createdAt,
          cursorId: cursor.id,
        },
      );
    }

    const rows = await query.getMany();
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);

    return {
      items,
      hasMore,
      nextCursor:
        hasMore && items.length > 0 ? items[items.length - 1].id : null,
    };
  }

  async findLatestByConversationIds(
    conversationIds: string[],
  ): Promise<Map<string, Message>> {
    if (conversationIds.length === 0) {
      return new Map();
    }

    const messages = await this.messageRepository
      .createQueryBuilder('message')
      .distinctOn(['message.conversationId'])
      .where('message.conversationId IN (:...conversationIds)', {
        conversationIds,
      })
      .andWhere('message.deletedAt IS NULL')
      .orderBy('message.conversationId', 'ASC')
      .addOrderBy('message.createdAt', 'DESC')
      .addOrderBy('message.id', 'DESC')
      .getMany();

    return new Map(
      messages.map((message) => [message.conversationId, message]),
    );
  }

  async countUnreadByConversationIds(
    userId: string,
    conversationIds: string[],
  ): Promise<Map<string, number>> {
    if (conversationIds.length === 0) {
      return new Map();
    }

    const rows = await this.messageRepository
      .createQueryBuilder('message')
      .innerJoin(
        ConversationParticipant,
        'participant',
        'participant.conversation_id = message.conversation_id AND participant.user_id = :userId',
        { userId },
      )
      .select('message.conversation_id', 'conversationId')
      .addSelect('COUNT(*)', 'unreadCount')
      .where('message.conversation_id IN (:...conversationIds)', {
        conversationIds,
      })
      .andWhere('message.sender_id <> :userId', { userId })
      .andWhere('message.deleted_at IS NULL')
      .andWhere(
        '(participant.last_read_at IS NULL OR message.created_at > participant.last_read_at)',
      )
      .groupBy('message.conversation_id')
      .getRawMany<{ conversationId: string; unreadCount: string }>();

    return new Map(
      rows.map((row) => [row.conversationId, Number(row.unreadCount)]),
    );
  }
}
