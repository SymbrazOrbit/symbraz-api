import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { TutorProfileService } from '../tutor-profile/tutor-profile.service';
import { TutorProfile } from '../tutor-profile/entities/tutor-profile.entity';
import { DayOfWeek } from '../tutor-profile/enums/day-of-week.enum';
import { type IAvailabilitySchedule } from '../tutor-profile/interfaces/availability-schedule.interface';
import {
  AvailabilityRuleInput,
  AvailabilityRuleProvider,
} from './providers/availability-rule.provider';
import { AvailabilityExceptionProvider } from './providers/availability-exception.provider';
import { SlotGenerationProvider } from './providers/slot-generation.provider';
import { TimezoneProvider } from './providers/timezone.provider';
import { CreateAvailabilityRuleDto } from './dtos/create-availability-rule.dto';
import { UpdateAvailabilityRuleDto } from './dtos/update-availability-rule.dto';
import { CreateAvailabilityExceptionDto } from './dtos/create-availability-exception.dto';
import {
  AvailabilitySlotsResponseDto,
  AvailabilitySlotDto,
} from './dtos/availability-slots-response.dto';
import { MyAvailabilityResponseDto } from './dtos/my-availability-response.dto';
import { AvailabilityRule } from './entities/availability-rule.entity';
import {
  AvailabilityException,
  AvailabilityExceptionType,
} from './entities/availability-exception.entity';
import {
  AvailabilityWindow,
  BookingTimeRange,
} from './interfaces/availability-window.interface';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const DAY_ORDER: Record<DayOfWeek, number> = {
  [DayOfWeek.MONDAY]: 1,
  [DayOfWeek.TUESDAY]: 2,
  [DayOfWeek.WEDNESDAY]: 3,
  [DayOfWeek.THURSDAY]: 4,
  [DayOfWeek.FRIDAY]: 5,
  [DayOfWeek.SATURDAY]: 6,
  [DayOfWeek.SUNDAY]: 7,
};

type NormalizedRuleInput = AvailabilityRuleInput;

export interface ReplaceAvailabilityRulesPayload {
  rules: CreateAvailabilityRuleDto[];
  timezone?: string;
}

export interface AssertSlotOptions {
  legacySchedule?: IAvailabilitySchedule | null;
  fallbackTimezone?: string;
  existingBookings?: BookingTimeRange[];
}

@Injectable()
export class TutorAvailabilityService {
  constructor(
    private readonly ruleProvider: AvailabilityRuleProvider,
    private readonly exceptionProvider: AvailabilityExceptionProvider,
    private readonly slotGenerationProvider: SlotGenerationProvider,
    private readonly timezoneProvider: TimezoneProvider,
    private readonly tutorProfileService: TutorProfileService,
  ) {}

  async getMyAvailability(userId: string): Promise<MyAvailabilityResponseDto> {
    const profile = await this.tutorProfileService.getByUserId(userId);

    const [rules, exceptions] = await Promise.all([
      this.ruleProvider.listByTutorProfile(profile.id),
      this.exceptionProvider.listByTutorProfile(profile.id),
    ]);

    const sortedRules = this.sortRules(rules);
    const timezone = this.resolveTimezone(
      sortedRules[0]?.timezone,
      profile.availability?.timezone,
    );
    const today = this.timezoneProvider.getTodayInTimezone(timezone);

    return {
      rules: sortedRules,
      exceptions: exceptions
        .filter((exception) => exception.date >= today)
        .sort(
          (first, second) =>
            first.date.localeCompare(second.date) ||
            (first.startTime ?? '').localeCompare(second.startTime ?? ''),
        ),
    };
  }

  async createRule(
    userId: string,
    dto: CreateAvailabilityRuleDto,
  ): Promise<AvailabilityRule> {
    const profile = await this.tutorProfileService.getByUserId(userId);
    const normalized = this.normalizeRuleInput(dto, profile);

    if (normalized.isActive) {
      await this.ruleProvider.assertNoOverlap(
        profile.id,
        normalized.day,
        normalized.startTime,
        normalized.endTime,
      );
    }

    return this.ruleProvider.create(profile.id, normalized);
  }

  async updateRule(
    userId: string,
    id: string,
    dto: UpdateAvailabilityRuleDto,
  ): Promise<AvailabilityRule> {
    const profile = await this.tutorProfileService.getByUserId(userId);
    const rule = await this.ruleProvider.findById(id);

    this.assertRuleOwnership(rule, profile);

    const merged: NormalizedRuleInput = {
      day: dto.day ?? rule.day,
      startTime: dto.startTime ?? rule.startTime,
      endTime: dto.endTime ?? rule.endTime,
      timezone:
        dto.timezone !== undefined
          ? this.validateTimezone(dto.timezone)
          : rule.timezone,
      isActive: dto.isActive ?? rule.isActive,
    };

    this.validateDay(merged.day);
    this.assertValidTimeRange(merged.startTime, merged.endTime);

    if (merged.isActive) {
      await this.ruleProvider.assertNoOverlap(
        profile.id,
        merged.day,
        merged.startTime,
        merged.endTime,
        rule.id,
      );
    }

    return this.ruleProvider.update(rule, merged);
  }

  async deleteRule(userId: string, id: string): Promise<AvailabilityRule> {
    const profile = await this.tutorProfileService.getByUserId(userId);
    const rule = await this.ruleProvider.findById(id);

    this.assertRuleOwnership(rule, profile);

    return this.ruleProvider.remove(rule);
  }

  async replaceWeeklyRules(
    userId: string,
    payload: CreateAvailabilityRuleDto[] | ReplaceAvailabilityRulesPayload,
  ): Promise<AvailabilityRule[]> {
    const profile = await this.tutorProfileService.getByUserId(userId);
    const fallbackTimezone = this.getLegacyTimezone(profile);

    let rawRules: CreateAvailabilityRuleDto[];
    let defaultTimezone = fallbackTimezone;

    if (Array.isArray(payload)) {
      rawRules = payload;
    } else if (payload && typeof payload === 'object') {
      if (payload.timezone !== undefined) {
        defaultTimezone = this.validateTimezone(payload.timezone);
      }

      if (!Array.isArray(payload.rules)) {
        throw new BadRequestException('rules must be an array');
      }

      rawRules = payload.rules;
    } else {
      throw new BadRequestException('rules must be an array');
    }

    const normalizedRules = rawRules.map((rule) => {
      const normalized = this.normalizeRuleInput(rule, profile);
      return {
        ...normalized,
        timezone:
          rule.timezone !== undefined
            ? this.validateTimezone(rule.timezone)
            : defaultTimezone,
      };
    });

    this.assertNoOverlapsWithinSet(normalizedRules);

    const saved = await this.ruleProvider.replaceForTutor(
      profile.id,
      normalizedRules,
    );

    return this.sortRules(saved);
  }

  async createException(
    userId: string,
    dto: CreateAvailabilityExceptionDto,
  ): Promise<AvailabilityException> {
    const profile = await this.tutorProfileService.getByUserId(userId);

    this.timezoneProvider.assertValidDate(dto.date);
    this.validateExceptionType(dto.type);

    let startTime: string | null = null;
    let endTime: string | null = null;

    if (dto.type === AvailabilityExceptionType.CUSTOM_HOURS) {
      if (!dto.startTime || !dto.endTime) {
        throw new BadRequestException(
          'startTime and endTime are required for custom_hours exceptions',
        );
      }

      this.assertValidTimeRange(dto.startTime, dto.endTime);
      startTime = dto.startTime;
      endTime = dto.endTime;
    }

    return this.exceptionProvider.create(profile.id, {
      date: dto.date,
      type: dto.type,
      startTime,
      endTime,
      reason: dto.reason ?? null,
    });
  }

  async deleteException(
    userId: string,
    id: string,
  ): Promise<AvailabilityException> {
    const profile = await this.tutorProfileService.getByUserId(userId);
    const exception = await this.exceptionProvider.findById(id);

    if (exception.tutorProfileId !== profile.id) {
      throw new ForbiddenException(
        'You do not own this availability exception',
      );
    }

    return this.exceptionProvider.remove(exception);
  }

  async getAvailabilityForTutor(
    tutorProfileId: string,
    date: string,
    durationMinutes: number,
    existingBookings: BookingTimeRange[] = [],
    options: {
      legacySchedule?: IAvailabilitySchedule | null;
      fallbackTimezone?: string;
    } = {},
  ): Promise<AvailabilitySlotsResponseDto> {
    return this.getSlots(
      tutorProfileId,
      date,
      durationMinutes,
      existingBookings,
      options.legacySchedule,
      options.fallbackTimezone,
    );
  }

  async getSlots(
    tutorProfileId: string,
    date: string,
    durationMinutes: number,
    existingBookings: BookingTimeRange[] = [],
    legacySchedule?: IAvailabilitySchedule | null,
    fallbackTimezone?: string,
  ): Promise<AvailabilitySlotsResponseDto> {
    this.timezoneProvider.assertValidDate(date);
    this.validateDurationMinutes(durationMinutes);

    const rules =
      await this.ruleProvider.listActiveByTutorProfile(tutorProfileId);
    const resolvedLegacy =
      rules.length > 0
        ? { legacySchedule, fallbackTimezone }
        : await this.resolveLegacySchedule(
            tutorProfileId,
            legacySchedule,
            fallbackTimezone,
          );

    return this.buildSlotsResponse(
      tutorProfileId,
      date,
      durationMinutes,
      existingBookings,
      rules,
      resolvedLegacy.legacySchedule,
      resolvedLegacy.fallbackTimezone,
    );
  }

  async assertSlotAvailable(
    tutorProfileId: string,
    scheduledStartAt: Date | string,
    scheduledEndAt: Date | string,
    options: AssertSlotOptions = {},
  ): Promise<void> {
    const start = new Date(scheduledStartAt);
    const end = new Date(scheduledEndAt);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid scheduled start or end time');
    }

    if (end.getTime() <= start.getTime()) {
      throw new BadRequestException(
        'scheduledEndAt must be after scheduledStartAt',
      );
    }

    const durationMs = end.getTime() - start.getTime();

    if (durationMs % 60_000 !== 0) {
      throw new BadRequestException(
        'Booking duration must be in whole minutes',
      );
    }

    const durationMinutes = durationMs / 60_000;
    this.validateDurationMinutes(durationMinutes);

    const rules =
      await this.ruleProvider.listActiveByTutorProfile(tutorProfileId);
    const resolvedLegacy =
      rules.length > 0
        ? {
            legacySchedule: options.legacySchedule,
            fallbackTimezone: options.fallbackTimezone,
          }
        : await this.resolveLegacySchedule(
            tutorProfileId,
            options.legacySchedule,
            options.fallbackTimezone,
          );
    const timezone = this.resolveTimezone(
      rules[0]?.timezone,
      resolvedLegacy.legacySchedule?.timezone ??
        resolvedLegacy.fallbackTimezone,
    );
    const localDate = this.timezoneProvider.getLocalDate(start, timezone);

    const availability = await this.buildSlotsResponse(
      tutorProfileId,
      localDate,
      durationMinutes,
      options.existingBookings ?? [],
      rules,
      resolvedLegacy.legacySchedule,
      resolvedLegacy.fallbackTimezone,
    );

    const slot = availability.slots.find(
      (candidate) =>
        candidate.startAt === start.toISOString() &&
        candidate.endAt === end.toISOString(),
    );

    if (!slot) {
      throw new BadRequestException(
        'Requested time is outside tutor availability',
      );
    }

    if (!slot.available) {
      throw new ConflictException('That time slot was just taken');
    }
  }

  private async buildSlotsResponse(
    tutorProfileId: string,
    date: string,
    durationMinutes: number,
    existingBookings: BookingTimeRange[],
    rules: AvailabilityRule[],
    legacySchedule: IAvailabilitySchedule | null | undefined,
    fallbackTimezone: string | undefined,
  ): Promise<AvailabilitySlotsResponseDto> {
    const timezone = this.resolveTimezone(
      rules[0]?.timezone,
      legacySchedule?.timezone ?? fallbackTimezone,
    );
    this.timezoneProvider.assertValidTimezone(timezone);

    let windows: AvailabilityWindow[] = [];
    let hasSchedule = false;

    if (rules.length > 0) {
      hasSchedule = true;
      windows = rules
        .filter((rule) => {
          const ruleTimezone = rule.timezone ?? timezone;
          this.timezoneProvider.assertValidTimezone(ruleTimezone);
          return (
            this.timezoneProvider.getDayOfWeek(date, ruleTimezone) === rule.day
          );
        })
        .map((rule) => ({
          startTime: rule.startTime,
          endTime: rule.endTime,
          timezone: rule.timezone ?? timezone,
          day: rule.day,
        }));
    } else if (legacySchedule?.weeklyHours?.length) {
      hasSchedule = true;
      const weekday = this.timezoneProvider.getDayOfWeek(date, timezone);
      windows = legacySchedule.weeklyHours
        .filter((window) => window.day === weekday)
        .map((window) => ({
          startTime: window.startTime,
          endTime: window.endTime,
          timezone,
          day: window.day,
        }));
    }

    if (!hasSchedule) {
      return { date, timezone, slots: [] };
    }

    const exceptions = await this.exceptionProvider.findForTutorOnDate(
      tutorProfileId,
      date,
    );
    const slots: AvailabilitySlotDto[] =
      this.slotGenerationProvider.generateSlots({
        date,
        durationMinutes,
        timezone,
        windows,
        exceptions,
        existingBookings,
      });

    return { date, timezone, slots };
  }

  private async resolveLegacySchedule(
    tutorProfileId: string,
    legacySchedule: IAvailabilitySchedule | null | undefined,
    fallbackTimezone: string | undefined,
  ): Promise<{
    legacySchedule: IAvailabilitySchedule | null | undefined;
    fallbackTimezone: string | undefined;
  }> {
    if (legacySchedule !== undefined && fallbackTimezone !== undefined) {
      return { legacySchedule, fallbackTimezone };
    }

    if (typeof this.tutorProfileService.getFullProfileById !== 'function') {
      return { legacySchedule, fallbackTimezone };
    }

    try {
      const profile =
        await this.tutorProfileService.getFullProfileById(tutorProfileId);

      return {
        legacySchedule:
          legacySchedule !== undefined ? legacySchedule : profile.availability,
        fallbackTimezone:
          fallbackTimezone !== undefined
            ? fallbackTimezone
            : profile.availability?.timezone,
      };
    } catch {
      return { legacySchedule, fallbackTimezone };
    }
  }

  private normalizeRuleInput(
    dto: CreateAvailabilityRuleDto,
    profile: TutorProfile,
  ): NormalizedRuleInput {
    this.validateDay(dto.day);
    this.assertValidTimeRange(dto.startTime, dto.endTime);

    return {
      day: dto.day,
      startTime: dto.startTime,
      endTime: dto.endTime,
      timezone:
        dto.timezone !== undefined
          ? this.validateTimezone(dto.timezone)
          : this.getLegacyTimezone(profile),
      isActive: dto.isActive ?? true,
    };
  }

  private validateDay(day: DayOfWeek): void {
    if (!Object.values(DayOfWeek).includes(day)) {
      throw new BadRequestException('Invalid day of week');
    }
  }

  private assertValidTimeRange(startTime: string, endTime: string): void {
    if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) {
      throw new BadRequestException('Time must be in HH:mm 24-hour format');
    }

    const startMinutes = this.timeToMinutes(startTime);
    const endMinutes = this.timeToMinutes(endTime);

    if (endMinutes <= startMinutes) {
      throw new BadRequestException('endTime must be after startTime');
    }
  }

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private validateTimezone(timezone: string): string {
    this.timezoneProvider.assertValidTimezone(timezone);
    return timezone;
  }

  private validateDurationMinutes(durationMinutes: number): void {
    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 15 ||
      durationMinutes > 240
    ) {
      throw new BadRequestException(
        'durationMinutes must be an integer between 15 and 240',
      );
    }
  }

  private validateExceptionType(type: AvailabilityExceptionType): void {
    if (
      type !== AvailabilityExceptionType.UNAVAILABLE &&
      type !== AvailabilityExceptionType.CUSTOM_HOURS
    ) {
      throw new BadRequestException('Invalid availability exception type');
    }
  }

  private assertRuleOwnership(
    rule: AvailabilityRule,
    profile: TutorProfile,
  ): void {
    if (rule.tutorProfileId !== profile.id) {
      throw new ForbiddenException('You do not own this availability rule');
    }
  }

  private assertNoOverlapsWithinSet(rules: NormalizedRuleInput[]): void {
    const activeRules = rules.filter((rule) => rule.isActive);

    for (const day of Object.values(DayOfWeek)) {
      const dayRules = activeRules
        .filter((rule) => rule.day === day)
        .sort((first, second) =>
          first.startTime.localeCompare(second.startTime),
        );

      for (let index = 1; index < dayRules.length; index += 1) {
        const previous = dayRules[index - 1];
        const current = dayRules[index];

        if (current.startTime < previous.endTime) {
          throw new ConflictException(
            'Availability rules overlap for this day',
          );
        }
      }
    }
  }

  private sortRules(rules: AvailabilityRule[]): AvailabilityRule[] {
    return [...rules].sort(
      (first, second) =>
        DAY_ORDER[first.day] - DAY_ORDER[second.day] ||
        first.startTime.localeCompare(second.startTime),
    );
  }

  private getLegacyTimezone(profile: TutorProfile): string {
    const legacyTimezone = profile.availability?.timezone;

    if (
      legacyTimezone &&
      this.timezoneProvider.isValidTimezone(legacyTimezone)
    ) {
      return legacyTimezone;
    }

    return 'UTC';
  }

  private resolveTimezone(
    primaryTimezone: string | undefined,
    fallbackTimezone: string | undefined,
  ): string {
    if (
      primaryTimezone &&
      this.timezoneProvider.isValidTimezone(primaryTimezone)
    ) {
      return primaryTimezone;
    }

    if (
      fallbackTimezone &&
      this.timezoneProvider.isValidTimezone(fallbackTimezone)
    ) {
      return fallbackTimezone;
    }

    return 'UTC';
  }
}
