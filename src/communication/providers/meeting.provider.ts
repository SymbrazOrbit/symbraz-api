import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { Meeting } from '../entities/meeting.entity';
import { MeetingStatus } from '../enums/meeting-status.enum';
import { ConversationProvider } from './conversation.provider';

@Injectable()
export class MeetingProvider {
  constructor(
    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
    private readonly conversationProvider: ConversationProvider,
  ) {}

  async createForEntity(
    conversationId: string,
    relatedEntityType: string,
    relatedEntityId: string,
    manager?: EntityManager,
  ): Promise<Meeting> {
    const meetingRepository = manager
      ? manager.getRepository(Meeting)
      : this.meetingRepository;
    const meeting = meetingRepository.create({
      conversationId,
      relatedEntityType,
      relatedEntityId,
    });

    return meetingRepository.save(meeting);
  }

  async start(id: string, userId: string): Promise<Meeting> {
    const meeting = await this.findById(id);

    await this.assertParticipant(meeting.conversationId, userId);

    if (meeting.status !== MeetingStatus.SCHEDULED) {
      throw new BadRequestException('Meeting is not in a startable state');
    }

    meeting.status = MeetingStatus.ACTIVE;
    meeting.startedAt = new Date();
    // Placeholder room identifier only, no real media server behind it yet.
    meeting.roomReference = randomUUID();

    return this.meetingRepository.save(meeting);
  }

  async end(id: string, userId: string): Promise<Meeting> {
    const meeting = await this.findById(id);

    await this.assertParticipant(meeting.conversationId, userId);

    meeting.status = MeetingStatus.ENDED;
    meeting.endedAt = new Date();

    return this.meetingRepository.save(meeting);
  }

  private async assertParticipant(
    conversationId: string,
    userId: string,
  ): Promise<void> {
    const isParticipant = await this.conversationProvider.isParticipant(
      conversationId,
      userId,
    );

    if (!isParticipant) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }
  }

  async findById(id: string): Promise<Meeting> {
    const meeting = await this.meetingRepository.findOne({ where: { id } });

    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    return meeting;
  }

  async findByRelatedEntity(
    relatedEntityType: string,
    relatedEntityId: string,
  ): Promise<Meeting> {
    const meeting = await this.meetingRepository.findOne({
      where: { relatedEntityType, relatedEntityId },
    });

    if (!meeting) {
      throw new NotFoundException('Meeting not found for this entity');
    }

    return meeting;
  }
}
