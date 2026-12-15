import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOneOptions, Repository } from 'typeorm';
import { Opportunity } from '../entities/opportunity.entity';
import { OpportunityStatus } from '../enums/opportunity-status.enum';
import { CreateOpportunityDto } from '../dtos/create-opportunity.dto';
import { UpdateOpportunityDto } from '../dtos/update-opportunity.dto';
import { EmployerOpportunityStatsDto } from '../dtos/employer-opportunity-stats.dto';
import { ProposalStatus } from '../enums/proposal-status.enum';

@Injectable()
export class OpportunityProvider {
  constructor(
    @InjectRepository(Opportunity)
    private readonly repo: Repository<Opportunity>,
  ) {}

  async create(
    employerUserId: string,
    dto: CreateOpportunityDto,
  ): Promise<Opportunity> {
    const opp = this.repo.create({
      ...dto,
      employerUserId,
      status: OpportunityStatus.DRAFT,
    });

    const saved = await this.repo.save(opp);
    return this.findById(saved.id);
  }

  async findById(
    id: string,
    manager?: EntityManager,
    lockForUpdate = false,
  ): Promise<Opportunity> {
    const repository = manager ? manager.getRepository(Opportunity) : this.repo;
    const options: FindOneOptions<Opportunity> = { where: { id } };
    if (manager && lockForUpdate) {
      options.lock = { mode: 'pessimistic_write' };
    } else {
      options.relations = ['employerUser'];
    }
    const opp = await repository.findOne(options);
    if (!opp) throw new NotFoundException('Opportunity not found');

    return opp;
  }

  async findOwnedById(
    id: string,
    employerUserId: string,
    manager?: EntityManager,
    lockForUpdate = false,
  ): Promise<Opportunity> {
    const opp = await this.findById(id, manager, lockForUpdate);
    this.assertOwnership(opp, employerUserId);
    return opp;
  }

  async update(
    id: string,
    employerUserId: string,
    dto: UpdateOpportunityDto,
  ): Promise<Opportunity> {
    const opp = await this.findById(id);
    this.assertOwnership(opp, employerUserId);
    Object.assign(opp, dto);

    return this.repo.save(opp);
  }

  async setStatus(
    id: string,
    employerUserId: string,
    status: OpportunityStatus,
    manager?: EntityManager,
  ): Promise<Opportunity> {
    const repository = manager ? manager.getRepository(Opportunity) : this.repo;
    const opp = await this.findById(id, manager);
    this.assertOwnership(opp, employerUserId);
    opp.status = status;

    return repository.save(opp);
  }

  async listByEmployer(employerUserId: string): Promise<Opportunity[]> {
    return this.repo.find({
      where: { employerUserId },
      relations: ['employerUser'],
    });
  }

  async getEmployerStats(
    employerUserId: string,
  ): Promise<EmployerOpportunityStatsDto> {
    const proposalStatuses = Object.values(ProposalStatus);
    const query = this.repo
      .createQueryBuilder('o')
      .leftJoin('proposals', 'p', 'p.opportunity_id = o.id')
      .select(
        'COUNT(DISTINCT o.id) FILTER (WHERE o.status = :openStatus)',
        'openPositions',
      )
      .addSelect(
        'COUNT(DISTINCT o.id) FILTER (WHERE o.status = :filledStatus)',
        'filled',
      )
      .addSelect('COUNT(p.id)', 'totalProposals')
      .where('o.employer_user_id = :employerUserId', { employerUserId })
      .setParameters({
        openStatus: OpportunityStatus.OPEN,
        filledStatus: OpportunityStatus.FILLED,
      });

    proposalStatuses.forEach((status, index) => {
      const key = `status${index}`;
      query
        .addSelect(
          `COUNT(p.id) FILTER (WHERE p.status = :${key})`,
          `proposalStatus${index}`,
        )
        .setParameter(key, status);
    });

    const raw: Record<string, string | number | null> | undefined =
      await query.getRawOne();

    const proposalsByStatus = proposalStatuses.reduce<
      Record<ProposalStatus, number>
    >(
      (counts, status, index) => {
        counts[status] = Number(raw?.[`proposalStatus${index}`] ?? 0);
        return counts;
      },
      {} as Record<ProposalStatus, number>,
    );

    return {
      openPositions: Number(raw?.openPositions ?? 0),
      filled: Number(raw?.filled ?? 0),
      totalProposals: Number(raw?.totalProposals ?? 0),
      proposalsByStatus,
    };
  }

  async search(filters: {
    skill?: string;
    industry?: string;
    type?: string;
  }): Promise<Opportunity[]> {
    const query = this.repo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.employerUser', 'employerUser')
      .where('o.status = :status', { status: OpportunityStatus.OPEN });

    if (filters.skill)
      query.andWhere(':skill = ANY(o.required_skills)', {
        skill: filters.skill,
      });

    if (filters.industry)
      query.andWhere('o.industry = :industry', { industry: filters.industry });

    if (filters.type) query.andWhere('o.type = :type', { type: filters.type });

    return query.getMany();
  }

  private assertOwnership(opp: Opportunity, employerUserId: string): void {
    if (opp.employerUserId !== employerUserId)
      throw new ForbiddenException('You do not own this opportunity');
  }
}
