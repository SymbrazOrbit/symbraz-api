import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AvailabilityRule } from '../entities/availability-rule.entity';
import { DayOfWeek } from '../../tutor-profile/enums/day-of-week.enum';

export type AvailabilityRuleInput = Pick<
  AvailabilityRule,
  'day' | 'startTime' | 'endTime' | 'timezone' | 'isActive'
>;

@Injectable()
export class AvailabilityRuleProvider {
  constructor(
    @InjectRepository(AvailabilityRule)
    private readonly ruleRepository: Repository<AvailabilityRule>,
  ) {}

  async listByTutorProfile(
    tutorProfileId: string,
  ): Promise<AvailabilityRule[]> {
    return this.ruleRepository.find({
      where: { tutorProfileId },
      order: { day: 'ASC', startTime: 'ASC' },
    });
  }

  async listActiveByTutorProfile(
    tutorProfileId: string,
  ): Promise<AvailabilityRule[]> {
    const rules = await this.ruleRepository.find({
      where: { tutorProfileId, isActive: true },
      order: { day: 'ASC', startTime: 'ASC' },
    });

    return rules.filter((rule) => rule.isActive !== false);
  }

  async findById(id: string): Promise<AvailabilityRule> {
    const rule = await this.ruleRepository.findOne({ where: { id } });

    if (!rule) {
      throw new NotFoundException('Availability rule not found');
    }

    return rule;
  }

  async findOverlappingRule(
    tutorProfileId: string,
    day: DayOfWeek,
    startTime: string,
    endTime: string,
    excludeId?: string,
  ): Promise<AvailabilityRule | null> {
    const rules = await this.listActiveByTutorProfile(tutorProfileId);

    return (
      rules.find(
        (rule) =>
          rule.id !== excludeId &&
          rule.day === day &&
          rule.startTime < endTime &&
          rule.endTime > startTime,
      ) ?? null
    );
  }

  async assertNoOverlap(
    tutorProfileId: string,
    day: DayOfWeek,
    startTime: string,
    endTime: string,
    excludeId?: string,
  ): Promise<void> {
    const overlapping = await this.findOverlappingRule(
      tutorProfileId,
      day,
      startTime,
      endTime,
      excludeId,
    );

    if (overlapping) {
      throw new ConflictException(
        'Availability rule overlaps an existing rule for this day',
      );
    }
  }

  async create(
    tutorProfileId: string,
    data: Partial<AvailabilityRuleInput>,
  ): Promise<AvailabilityRule> {
    const rule = this.ruleRepository.create({
      ...data,
      tutorProfileId,
    });

    return this.ruleRepository.save(rule);
  }

  async update(
    rule: AvailabilityRule,
    data: Partial<AvailabilityRuleInput>,
  ): Promise<AvailabilityRule> {
    Object.assign(rule, data);
    return this.ruleRepository.save(rule);
  }

  async remove(ruleOrId: AvailabilityRule | string): Promise<AvailabilityRule> {
    const rule =
      typeof ruleOrId === 'string' ? await this.findById(ruleOrId) : ruleOrId;

    await this.ruleRepository.remove(rule);
    return rule;
  }

  async replaceForTutor(
    tutorProfileId: string,
    rules: AvailabilityRuleInput[],
  ): Promise<AvailabilityRule[]> {
    const manager = this.ruleRepository.manager;

    if (manager && typeof manager.transaction === 'function') {
      return manager.transaction(async (transactionalManager) => {
        await transactionalManager.delete(AvailabilityRule, { tutorProfileId });

        if (rules.length === 0) {
          return [];
        }

        const repository = transactionalManager.getRepository(AvailabilityRule);
        const entities = rules.map((rule) =>
          repository.create({ ...rule, tutorProfileId }),
        );

        return repository.save(entities);
      });
    }

    const existing = await this.listByTutorProfile(tutorProfileId);

    if (existing.length > 0) {
      await this.ruleRepository.remove(existing);
    }

    if (rules.length === 0) {
      return [];
    }

    const entities = rules.map((rule) =>
      this.ruleRepository.create({ ...rule, tutorProfileId }),
    );
    const saved = await this.ruleRepository.save(entities);

    return Array.isArray(saved) ? saved : [saved];
  }
}
