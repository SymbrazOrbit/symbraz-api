import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { Meeting } from '../entities/meeting.entity';
import { MeetingStatus } from '../enums/meeting-status.enum';

@Injectable()
export class MeetingProvider {
  constructor(
    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
  ) {}

  async createForEntity(
    conversationId: string,
    relatedEntityType: string,
    relatedEntityId: string,
  ): Promise<Meeting> {
    const meeting = this.meetingRepository.create({
      conversationId,
      relatedEntityType,
      relatedEntityId,
    });

    return this.meetingRepository.save(meeting);
  }

  async start(id: string): Promise<Meeting> {
    const meeting = await this.findById(id);

    if (meeting.status !== MeetingStatus.SCHEDULED) {
      throw new BadRequestException('Meeting is not in a startable state');
    }

    meeting.status = MeetingStatus.ACTIVE;
    meeting.startedAt = new Date();
    // Placeholder room identifier only, no real media server behind it yet.
    meeting.roomReference = randomUUID();

    return this.meetingRepository.save(meeting);
  }

  async end(id: string): Promise<Meeting> {
    const meeting = await this.findById(id);

    meeting.status = MeetingStatus.ENDED;
    meeting.endedAt = new Date();

    return this.meetingRepository.save(meeting);
  }

  async findById(id: string): Promise<Meeting> {
    const meeting = await this.meetingRepository.findOne({ where: { id } });

    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    return meeting;
  }

  async findByRelatedEntity(relatedEntityType: string, relatedEntityId: string): Promise<Meeting> {
    const meeting = await this.meetingRepository.findOne({
      where: { relatedEntityType, relatedEntityId },
    });

    if (!meeting) {
      throw new NotFoundException('Meeting not found for this entity');
    }

    return meeting;
  }
}