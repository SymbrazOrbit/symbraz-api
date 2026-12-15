import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { TutorAvailabilityService } from './tutor-availability.service';
import { AvailabilityRuleProvider } from './providers/availability-rule.provider';
import { AvailabilityExceptionProvider } from './providers/availability-exception.provider';
import { SlotGenerationProvider } from './providers/slot-generation.provider';
import { TimezoneProvider } from './providers/timezone.provider';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { DayOfWeek } from '../tutor-profile/enums/day-of-week.enum';
import { AvailabilityRule } from './entities/availability-rule.entity';
import { AvailabilityExceptionType } from './entities/availability-exception.entity';

describe('TutorAvailabilityService', () => {
  const USER_ID = 'user-1';
  const PROFILE_ID = 'profile-1';
  const RULE_ID = 'rule-1';
  const now = new Date('2026-08-10T09:00:00.000Z');

  let service: TutorAvailabilityService;
  let ruleProvider: {
    listByTutorProfile: jest.Mock;
    listActiveByTutorProfile: jest.Mock;
    findById: jest.Mock;
    assertNoOverlap: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
    replaceForTutor: jest.Mock;
  };
  let exceptionProvider: {
    listByTutorProfile: jest.Mock;
    findForTutorOnDate: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    remove: jest.Mock;
  };
  let tutorProfileService: {
    getByUserId: jest.Mock;
    getFullProfileById: jest.Mock;
  };

  const rule = (overrides: Partial<AvailabilityRule> = {}): AvailabilityRule =>
    ({
      id: RULE_ID,
      tutorProfileId: PROFILE_ID,
      day: DayOfWeek.MONDAY,
      startTime: '09:00',
      endTime: '11:00',
      timezone: 'Africa/Lagos',
      isActive: true,
      ...overrides,
    }) as AvailabilityRule;

  beforeEach(async () => {
    jest.useFakeTimers().setSystemTime(now);

    ruleProvider = {
      listByTutorProfile: jest.fn().mockResolvedValue([]),
      listActiveByTutorProfile: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      assertNoOverlap: jest.fn().mockResolvedValue(undefined),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      replaceForTutor: jest.fn(),
    };
    exceptionProvider = {
      listByTutorProfile: jest.fn().mockResolvedValue([]),
      findForTutorOnDate: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      create: jest.fn(),
      remove: jest.fn(),
    };
    tutorProfileService = {
      getByUserId: jest.fn().mockResolvedValue({
        id: PROFILE_ID,
        userId: USER_ID,
        availability: null,
      }),
      getFullProfileById: jest.fn().mockResolvedValue({
        id: PROFILE_ID,
        availability: null,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TutorAvailabilityService,
        { provide: AvailabilityRuleProvider, useValue: ruleProvider },
        { provide: AvailabilityExceptionProvider, useValue: exceptionProvider },
        {
          provide: SlotGenerationProvider,
          useValue: new SlotGenerationProvider(new TimezoneProvider()),
        },
        { provide: TimezoneProvider, useValue: new TimezoneProvider() },
        { provide: TutorProfileService, useValue: tutorProfileService },
      ],
    }).compile();

    service = module.get(TutorAvailabilityService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('rejects overlapping rules and validates time ranges', async () => {
    await expect(
      service.createRule(USER_ID, {
        day: DayOfWeek.MONDAY,
        startTime: '10:00',
        endTime: '09:00',
      }),
    ).rejects.toThrow(BadRequestException);

    ruleProvider.assertNoOverlap.mockRejectedValueOnce(
      new ConflictException(
        'Availability rule overlaps an existing rule for this day',
      ),
    );

    await expect(
      service.createRule(USER_ID, {
        day: DayOfWeek.MONDAY,
        startTime: '09:00',
        endTime: '12:00',
        timezone: 'Africa/Lagos',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('forbids editing or deleting another tutor rule', async () => {
    ruleProvider.findById.mockResolvedValue(
      rule({ tutorProfileId: 'other-profile' }),
    );

    await expect(
      service.updateRule(USER_ID, RULE_ID, { startTime: '10:00' }),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.deleteRule(USER_ID, RULE_ID)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('generates slots in tutor timezone and excludes active bookings', async () => {
    ruleProvider.listActiveByTutorProfile.mockResolvedValue([rule()]);
    exceptionProvider.findForTutorOnDate.mockResolvedValue([]);

    const result = await service.getSlots(PROFILE_ID, '2026-08-10', 60, [
      {
        scheduledStartAt: new Date('2026-08-10T08:00:00.000Z'),
        scheduledEndAt: new Date('2026-08-10T09:00:00.000Z'),
      },
    ]);

    expect(result.timezone).toBe('Africa/Lagos');
    expect(result.slots).toEqual([
      {
        startAt: '2026-08-10T08:00:00.000Z',
        endAt: '2026-08-10T09:00:00.000Z',
        available: false,
      },
      {
        startAt: '2026-08-10T09:00:00.000Z',
        endAt: '2026-08-10T10:00:00.000Z',
        available: true,
      },
    ]);
  });

  it('accepts an available slot and rejects a time outside availability', async () => {
    ruleProvider.listActiveByTutorProfile.mockResolvedValue([rule()]);
    exceptionProvider.findForTutorOnDate.mockResolvedValue([]);

    await expect(
      service.assertSlotAvailable(
        PROFILE_ID,
        new Date('2026-08-10T09:00:00.000Z'),
        new Date('2026-08-10T10:00:00.000Z'),
      ),
    ).resolves.toBeUndefined();

    await expect(
      service.assertSlotAvailable(
        PROFILE_ID,
        new Date('2026-08-10T11:00:00.000Z'),
        new Date('2026-08-10T12:00:00.000Z'),
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('validates custom hours exceptions', async () => {
    await expect(
      service.createException(USER_ID, {
        type: AvailabilityExceptionType.CUSTOM_HOURS,
        date: '2026-08-10',
      }),
    ).rejects.toThrow(BadRequestException);

    exceptionProvider.create.mockResolvedValue({ id: 'exception-1' });

    await service.createException(USER_ID, {
      type: AvailabilityExceptionType.UNAVAILABLE,
      date: '2026-08-10',
      reason: 'Holiday',
    });

    expect(exceptionProvider.create).toHaveBeenCalledWith(PROFILE_ID, {
      date: '2026-08-10',
      type: AvailabilityExceptionType.UNAVAILABLE,
      startTime: null,
      endTime: null,
      reason: 'Holiday',
    });
  });
});
