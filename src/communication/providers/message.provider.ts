import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message } from '../entities/message.entity';
import { ConversationProvider } from './conversation.provider';

@Injectable()
export class MessageProvider {
  constructor(
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    private readonly conversationProvider: ConversationProvider,
  ) {}

  async send(conversationId: string, senderId: string, content: string): Promise<Message> {
    const isParticipant = await this.conversationProvider.isParticipant(conversationId, senderId);

    if (!isParticipant) {
      throw new ForbiddenException('You are not a participant in this conversation');
    }

    const message = this.messageRepository.create({ conversationId, senderId, content });

    return this.messageRepository.save(message);
  }

  async listByConversation(conversationId: string, userId: string): Promise<Message[]> {
    const isParticipant = await this.conversationProvider.isParticipant(conversationId, userId);

    if (!isParticipant) {
      throw new ForbiddenException('You are not a participant in this conversation');
    }

    return this.messageRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
  }
}