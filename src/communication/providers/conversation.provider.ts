import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Conversation } from '../entities/conversation.entity';
import { ConversationParticipant } from '../entities/conversation-participant.entity';
import { ConversationType } from '../enums/conversation-type.enum';

export interface PaginatedConversations {
  items: Conversation[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

@Injectable()
export class ConversationProvider {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(ConversationParticipant)
    private readonly participantRepository: Repository<ConversationParticipant>,
  ) {}

  async createForEntity(
    type: ConversationType,
    relatedEntityType: string,
    relatedEntityId: string,
    participantUserIds: string[],
    manager?: EntityManager,
  ): Promise<Conversation> {
    const conversationRepository = manager
      ? manager.getRepository(Conversation)
      : this.conversationRepository;
    const participantRepository = manager
      ? manager.getRepository(ConversationParticipant)
      : this.participantRepository;
    const conversation = await conversationRepository.save(
      conversationRepository.create({
        type,
        relatedEntityType,
        relatedEntityId,
      }),
    );

    await participantRepository.save(
      participantUserIds.map((userId) =>
        participantRepository.create({
          conversationId: conversation.id,
          userId,
        }),
      ),
    );

    return conversation;
  }

  async findById(id: string): Promise<Conversation> {
    const conversation = await this.conversationRepository.findOne({
      where: { id },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  async isParticipant(
    conversationId: string,
    userId: string,
  ): Promise<boolean> {
    const participant = await this.participantRepository.findOne({
      where: { conversationId, userId },
    });

    return !!participant;
  }

  async listConversationIdsForUser(userId: string): Promise<string[]> {
    const participations = await this.participantRepository.find({
      where: { userId },
      select: ['conversationId'],
    });

    return participations.map((participant) => participant.conversationId);
  }

  async listForUser(
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<PaginatedConversations> {
    const [items, total] = await this.conversationRepository
      .createQueryBuilder('conversation')
      .innerJoin(
        'conversation.participants',
        'membership',
        'membership.user_id = :userId',
        { userId },
      )
      .leftJoinAndSelect('conversation.participants', 'participant')
      .leftJoinAndSelect('participant.user', 'participantUser')
      .orderBy('conversation.updatedAt', 'DESC')
      .addOrderBy('conversation.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  async markRead(conversationId: string, userId: string): Promise<Date> {
    const participant = await this.participantRepository.findOne({
      where: { conversationId, userId },
    });

    if (!participant) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }

    const lastReadAt = new Date();
    participant.lastReadAt = lastReadAt;
    await this.participantRepository.save(participant);
    return lastReadAt;
  }
}
