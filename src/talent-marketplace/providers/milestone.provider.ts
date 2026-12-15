import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Milestone } from '../entities/milestone.entity';
import { MilestoneStatus } from '../enums/milestone-status.enum';

@Injectable()
export class MilestoneProvider {
  constructor(
    @InjectRepository(Milestone) private readonly repo: Repository<Milestone>,
  ) {}

  async createMany(
    contractId: string,
    milestones: {
      title: string;
      description: string;
      amount: string;
      dueDate?: string;
    }[],
    manager?: EntityManager,
  ): Promise<Milestone[]> {
    const repository = manager ? manager.getRepository(Milestone) : this.repo;
    const entities = milestones.map((m) =>
      repository.create({
        contractId,
        title: m.title,
        description: m.description,
        amount: m.amount,
        dueDate: m.dueDate ? new Date(m.dueDate) : undefined,
      }),
    );
    return repository.save(entities);
  }

  async attachEscrowHold(
    id: string,
    escrowHoldId: string,
    manager?: EntityManager,
  ): Promise<Milestone> {
    const repository = manager ? manager.getRepository(Milestone) : this.repo;
    const milestone = await this.findById(id, manager);
    milestone.escrowHoldId = escrowHoldId;
    return repository.save(milestone);
  }

  async findById(id: string, manager?: EntityManager): Promise<Milestone> {
    const repository = manager ? manager.getRepository(Milestone) : this.repo;
    const milestone = await repository.findOne({ where: { id } });
    if (!milestone) throw new NotFoundException('Milestone not found');
    return milestone;
  }

  async assertBelongsToContract(
    id: string,
    contractId: string,
  ): Promise<Milestone> {
    const milestone = await this.findById(id);

    if (milestone.contractId !== contractId) {
      throw new BadRequestException(
        'Milestone does not belong to the referenced contract',
      );
    }

    return milestone;
  }

  async submit(id: string, deliverableUrls: string[]): Promise<Milestone> {
    const milestone = await this.findById(id);
    if (milestone.status !== MilestoneStatus.PENDING) {
      throw new BadRequestException('Milestone is not pending');
    }
    milestone.status = MilestoneStatus.SUBMITTED;
    milestone.deliverableUrls = deliverableUrls ?? [];
    milestone.submittedAt = new Date();
    return this.repo.save(milestone);
  }

  async approve(id: string): Promise<Milestone> {
    const milestone = await this.findById(id);
    if (milestone.status !== MilestoneStatus.SUBMITTED) {
      throw new BadRequestException('Milestone is not submitted');
    }
    milestone.status = MilestoneStatus.PAID;
    milestone.approvedAt = new Date();
    return this.repo.save(milestone);
  }

  async dispute(id: string, manager?: EntityManager): Promise<Milestone> {
    const repository = manager ? manager.getRepository(Milestone) : this.repo;
    const milestone = await repository.findOne({ where: { id } });

    if (!milestone) throw new NotFoundException('Milestone not found');

    milestone.status = MilestoneStatus.DISPUTED;
    return repository.save(milestone);
  }

  async resolveDispute(
    id: string,
    targetStatus: MilestoneStatus,
  ): Promise<Milestone> {
    const milestone = await this.findById(id);

    if (
      targetStatus !== MilestoneStatus.PAID &&
      targetStatus !== MilestoneStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Dispute resolution must pay or cancel the milestone',
      );
    }

    if (milestone.status === targetStatus) {
      return milestone;
    }

    if (
      milestone.status === MilestoneStatus.PAID ||
      milestone.status === MilestoneStatus.CANCELLED
    ) {
      throw new BadRequestException('Milestone is already paid or cancelled');
    }

    if (targetStatus === MilestoneStatus.PAID) {
      milestone.approvedAt = new Date();
    }

    milestone.status = targetStatus;
    return this.repo.save(milestone);
  }

  async listByContract(contractId: string): Promise<Milestone[]> {
    return this.repo.find({ where: { contractId } });
  }

  async allPaid(contractId: string): Promise<boolean> {
    const milestones = await this.listByContract(contractId);
    return (
      milestones.length > 0 &&
      milestones.every((m) => m.status === MilestoneStatus.PAID)
    );
  }
}
