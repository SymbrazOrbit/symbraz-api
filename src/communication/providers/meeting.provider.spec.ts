import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
import { MeetingProvider } from './meeting.provider';
import { ConversationProvider } from './conversation.provider';
import { Meeting } from '../entities/meeting.entity';
import { MeetingStatus } from '../enums/meeting-status.enum';

describe('MeetingProvider', () => {
  const MEETING_ID = 'meeting-1';
  const CONVERSATION_ID = 'conversation-1';
  const PARTICIPANT_ID = 'user-1';
  const STRANGER_ID = 'user-2';

  let provider: MeetingProvider;
  let meetingRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let conversationProvider: { isParticipant: jest.Mock };

  function meetingWith(overrides: Partial<Meeting> = {}): Meeting {
    return {
      id: MEETING_ID,
      conversationId: CONVERSATION_ID,
      status: MeetingStatus.SCHEDULED,
      roomReference: undefined,
      startedAt: null,
      endedAt: null,
      ...overrides,
    };
  }

  beforeEach(async () => {
    meetingRepo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
    meetingRepo.save.mockImplementation((meeting: Meeting) =>
      Promise.resolve(meeting),
    );
    conversationProvider = { isParticipant: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MeetingProvider,
        { provide: getRepositoryToken(Meeting), useValue: meetingRepo },
        { provide: ConversationProvider, useValue: conversationProvider },
      ],
    }).compile();

    provider = module.get(MeetingProvider);
  });

  describe('start', () => {
    it('starts the meeting for a participant', async () => {
      meetingRepo.findOne.mockResolvedValue(meetingWith());
      conversationProvider.isParticipant.mockResolvedValue(true);

      const result = await provider.start(MEETING_ID, PARTICIPANT_ID);

      expect(result.status).toBe(MeetingStatus.ACTIVE);
      expect(result.startedAt).toBeInstanceOf(Date);
      expect(result.roomReference).toBeDefined();
      expect(conversationProvider.isParticipant).toHaveBeenCalledWith(
        CONVERSATION_ID,
        PARTICIPANT_ID,
      );
    });

    it('rejects a non-participant with a 403', async () => {
      meetingRepo.findOne.mockResolvedValue(meetingWith());
      conversationProvider.isParticipant.mockResolvedValue(false);

      await expect(provider.start(MEETING_ID, STRANGER_ID)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('end', () => {
    it('ends the meeting for a participant', async () => {
      meetingRepo.findOne.mockResolvedValue(
        meetingWith({ status: MeetingStatus.ACTIVE }),
      );
      conversationProvider.isParticipant.mockResolvedValue(true);

      const result = await provider.end(MEETING_ID, PARTICIPANT_ID);

      expect(result.status).toBe(MeetingStatus.ENDED);
      expect(result.endedAt).toBeInstanceOf(Date);
    });

    it('rejects a non-participant with a 403', async () => {
      meetingRepo.findOne.mockResolvedValue(meetingWith());
      conversationProvider.isParticipant.mockResolvedValue(false);

      await expect(provider.end(MEETING_ID, STRANGER_ID)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
