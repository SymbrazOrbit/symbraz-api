import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  FindOneOptions,
  Not,
  QueryFailedError,
  Repository,
} from 'typeorm';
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
    const existing = await this.repo.findOne({
      where: {
        opportunityId,
        expertUserId,
        status: Not(ProposalStatus.WITHDRAWN),
      },
    });
    if (existing) {
      throw new ConflictException(
        'You have already submitted a proposal for this opportunity',
      );
    }

    const proposal = this.repo.create({ opportunityId, expertUserId, ...dto });
    try {
      const saved = await this.repo.save(proposal);
      return await this.findById(saved.id);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new ConflictException(
          'You have already submitted a proposal for this opportunity',
        );
      }
      throw error;
    }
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

    const withdrawableStatuses = [
      ProposalStatus.SUBMITTED,
      ProposalStatus.SHORTLISTED,
      ProposalStatus.REVISION_REQUESTED,
    ];
    if (!withdrawableStatuses.includes(proposal.status)) {
      throw new BadRequestException(
        'Proposal cannot be withdrawn from its current status',
      );
    }

    proposal.status = ProposalStatus.WITHDRAWN;
    return this.repo.save(proposal);
  }

  async listByOpportunity(opportunityId: string): Promise<Proposal[]> {
    return this.repo.find({
      where: { opportunityId },
      relations: ['expertUser', 'opportunity', 'opportunity.employerUser'],
    });
  }

  async listReceivedByEmployer(
    employerUserId: string,
    filters: {
      status?: ProposalStatus;
      opportunityId?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<{
    items: Proposal[];
    total: number;
    page: number;
    limit: number;
    pages: number;
  }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const query = this.repo
      .createQueryBuilder('proposal')
      .innerJoinAndSelect('proposal.opportunity', 'opportunity')
      .innerJoinAndSelect('opportunity.employerUser', 'employerUser')
      .innerJoinAndSelect('proposal.expertUser', 'expertUser')
      .where('opportunity.employer_user_id = :employerUserId', {
        employerUserId,
      });

    if (filters.status) {
      query.andWhere('proposal.status = :status', { status: filters.status });
    }
    if (filters.opportunityId) {
      query.andWhere('proposal.opportunity_id = :opportunityId', {
        opportunityId: filters.opportunityId,
      });
    }

    const [items, total] = await query
      .orderBy('proposal.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  async listByExpert(expertUserId: string): Promise<Proposal[]> {
    return this.repo.find({
      where: { expertUserId },
      relations: ['expertUser', 'opportunity', 'opportunity.employerUser'],
    });
  }
}
