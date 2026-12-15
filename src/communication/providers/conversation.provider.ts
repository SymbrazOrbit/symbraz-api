import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Conversation } from '../entities/conversation.entity';
import { ConversationParticipant } from '../entities/conversation-participant.entity';
import { ConversationType } from '../enums/conversation-type.enum';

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

  async listForUser(userId: string): Promise<Conversation[]> {
    const participations = await this.participantRepository.find({
      where: { userId },
    });
    const ids = participations.map((p) => p.conversationId);

    if (ids.length === 0) return [];

    return this.conversationRepository.findByIds(ids);
  }

  async markRead(conversationId: string, userId: string): Promise<void> {
    await this.participantRepository.update(
      { conversationId, userId },
      { lastReadAt: new Date() },
    );
  }
}
