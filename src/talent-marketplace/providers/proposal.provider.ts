import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOneOptions, Repository } from 'typeorm';
import { Proposal } from '../entities/proposal.entity';
import { ProposalStatus } from '../enums/proposal-status.enum';
import { CreateProposalDto } from '../dtos/create-proposal.dto';

@Injectable()
export class ProposalProvider {
  constructor(
    @InjectRepository(Proposal) private readonly repo: Repository<Proposal>,
  ) {}

  async create(
    opportunityId: string,
    expertUserId: string,
    dto: CreateProposalDto,
  ): Promise<Proposal> {
    const proposal = this.repo.create({ opportunityId, expertUserId, ...dto });
    const saved = await this.repo.save(proposal);
    return this.findById(saved.id);
  }

  async findById(
    id: string,
    manager?: EntityManager,
    lockForUpdate = false,
  ): Promise<Proposal> {
    const repository = manager ? manager.getRepository(Proposal) : this.repo;
    const options: FindOneOptions<Proposal> = { where: { id } };
    if (manager && lockForUpdate) {
      options.lock = { mode: 'pessimistic_write' };
    } else {
      options.relations = [
        'expertUser',
        'opportunity',
        'opportunity.employerUser',
      ];
    }
    const proposal = await repository.findOne(options);
    if (!proposal) throw new NotFoundException('Proposal not found');
    return proposal;
  }

  async setStatus(
    id: string,
    status: ProposalStatus,
    allowedFrom: ProposalStatus[],
    manager?: EntityManager,
  ): Promise<Proposal> {
    const repository = manager ? manager.getRepository(Proposal) : this.repo;
    const proposal = await this.findById(id, manager, Boolean(manager));
    if (!allowedFrom.includes(proposal.status)) {
      throw new BadRequestException(
        'Proposal is not in a valid state for this action',
      );
    }
    proposal.status = status;
    return repository.save(proposal);
  }

  async countAcceptedByOpportunity(
    opportunityId: string,
    manager?: EntityManager,
  ): Promise<number> {
    const repository = manager ? manager.getRepository(Proposal) : this.repo;
    return repository.count({
      where: { opportunityId, status: ProposalStatus.ACCEPTED },
    });
  }

  async withdraw(id: string, expertUserId: string): Promise<Proposal> {
    const proposal = await this.findById(id);
    if (proposal.expertUserId !== expertUserId)
      throw new ForbiddenException('Not your proposal');
    proposal.status = ProposalStatus.WITHDRAWN;
    return this.repo.save(proposal);
  }

  async listByOpportunity(opportunityId: string): Promise<Proposal[]> {
    return this.repo.find({
      where: { opportunityId },
      relations: ['expertUser', 'opportunity', 'opportunity.employerUser'],
    });
  }

  async listByExpert(expertUserId: string): Promise<Proposal[]> {
    return this.repo.find({
      where: { expertUserId },
      relations: ['expertUser', 'opportunity', 'opportunity.employerUser'],
    });
  }
}
