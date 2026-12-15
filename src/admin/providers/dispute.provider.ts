import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Dispute } from '../entities/dispute.entity';
import { DisputeStatus } from '../enums/dispute-status.enum';
import { DisputeResolution } from '../enums/dispute-resolution.enum';

const OPEN_DISPUTE_STATUSES = [
  DisputeStatus.OPEN,
  DisputeStatus.UNDER_REVIEW,
  DisputeStatus.APPEALED,
];

@Injectable()
export class DisputeProvider {
  constructor(
    @InjectRepository(Dispute) private readonly repo: Repository<Dispute>,
  ) {}

  create(data: Partial<Dispute>, manager?: EntityManager): Promise<Dispute> {
    const repo = this.repositoryFor(manager);
    return repo.save(repo.create({ ...data, status: DisputeStatus.OPEN }));
  }

  async findById(id: string): Promise<Dispute> {
    const dispute = await this.repo.findOne({ where: { id } });
    if (!dispute) throw new NotFoundException('Dispute not found');
    return dispute;
  }

  async assign(id: string, adminId: string): Promise<Dispute> {
    const dispute = await this.findById(id);
    dispute.assignedAdminId = adminId;
    dispute.status = DisputeStatus.UNDER_REVIEW;
    return this.repo.save(dispute);
  }

  async resolve(
    id: string,
    resolution: DisputeResolution,
    notes: string,
  ): Promise<Dispute> {
    const dispute = await this.findById(id);
    if (dispute.status === DisputeStatus.RESOLVED)
      throw new BadRequestException('Dispute already resolved');
    dispute.resolution = resolution;
    dispute.decisionNotes = notes;
    dispute.status = DisputeStatus.RESOLVED;
    dispute.resolvedAt = new Date();
    return this.repo.save(dispute);
  }

  listOpen(): Promise<Dispute[]> {
    return this.repo.find({ where: { status: DisputeStatus.OPEN } });
  }

  async hasOpenDisputeForEntity(
    relatedEntityId: string,
    relatedEntityType: string,
  ): Promise<boolean> {
    const count = await this.repo.count({
      where: {
        relatedEntityId,
        relatedEntityType,
        status: In(OPEN_DISPUTE_STATUSES),
      },
    });
    return count > 0;
  }

  listByRaisedByUserId(raisedByUserId: string): Promise<Dispute[]> {
    return this.repo.find({
      where: { raisedByUserId },
      order: { createdAt: 'DESC' },
    });
  }

  private repositoryFor(manager?: EntityManager): Repository<Dispute> {
    return manager ? manager.getRepository(Dispute) : this.repo;
  }
}
