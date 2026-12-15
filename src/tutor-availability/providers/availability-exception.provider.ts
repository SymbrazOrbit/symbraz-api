import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AvailabilityException } from '../entities/availability-exception.entity';

export type AvailabilityExceptionInput = Pick<
  AvailabilityException,
  'date' | 'type' | 'startTime' | 'endTime' | 'reason'
>;

@Injectable()
export class AvailabilityExceptionProvider {
  constructor(
    @InjectRepository(AvailabilityException)
    private readonly exceptionRepository: Repository<AvailabilityException>,
  ) {}

  async listByTutorProfile(
    tutorProfileId: string,
  ): Promise<AvailabilityException[]> {
    return this.exceptionRepository.find({
      where: { tutorProfileId },
      order: { date: 'ASC', startTime: 'ASC' },
    });
  }

  async listUpcomingByTutorProfile(
    tutorProfileId: string,
    fromDate: string,
  ): Promise<AvailabilityException[]> {
    const exceptions = await this.listByTutorProfile(tutorProfileId);
    return exceptions.filter((exception) => exception.date >= fromDate);
  }

  async findForTutorOnDate(
    tutorProfileId: string,
    date: string,
  ): Promise<AvailabilityException[]> {
    return this.exceptionRepository.find({
      where: { tutorProfileId, date },
      order: { startTime: 'ASC' },
    });
  }

  async findById(id: string): Promise<AvailabilityException> {
    const exception = await this.exceptionRepository.findOne({
      where: { id },
    });

    if (!exception) {
      throw new NotFoundException('Availability exception not found');
    }

    return exception;
  }

  async create(
    tutorProfileId: string,
    data: Partial<AvailabilityExceptionInput>,
  ): Promise<AvailabilityException> {
    const exception = this.exceptionRepository.create({
      ...data,
      tutorProfileId,
    });

    return this.exceptionRepository.save(exception);
  }

  async remove(
    exceptionOrId: AvailabilityException | string,
  ): Promise<AvailabilityException> {
    const exception =
      typeof exceptionOrId === 'string'
        ? await this.findById(exceptionOrId)
        : exceptionOrId;

    await this.exceptionRepository.remove(exception);
    return exception;
  }
}
