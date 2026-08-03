import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Proposal } from '../entities/proposal.entity';
import { ProposalStatus } from '../enums/proposal-status.enum';
import { CreateProposalDto } from '../dtos/create-proposal.dto';

@Injectable()
export class ProposalProvider {
  constructor(@InjectRepository(Proposal) private readonly repo: Repository<Proposal>) {}

  async create(opportunityId: string, expertUserId: string, dto: CreateProposalDto): Promise<Proposal> {
    const proposal = this.repo.create({ opportunityId, expertUserId, ...dto });
    return this.repo.save(proposal);
  }

  async findById(id: string): Promise<Proposal> {
    const proposal = await this.repo.findOne({ where: { id } });
    if (!proposal) throw new NotFoundException('Proposal not found');
    return proposal;
  }

  async setStatus(
    id: string,
    status: ProposalStatus,
    allowedFrom: ProposalStatus[],
  ): Promise<Proposal> {
    const proposal = await this.findById(id);
    if (!allowedFrom.includes(proposal.status)) {
      throw new BadRequestException('Proposal is not in a valid state for this action');
    }
    proposal.status = status;
    return this.repo.save(proposal);
  }

  async withdraw(id: string, expertUserId: string): Promise<Proposal> {
    const proposal = await this.findById(id);
    if (proposal.expertUserId !== expertUserId) throw new ForbiddenException('Not your proposal');
    proposal.status = ProposalStatus.WITHDRAWN;
    return this.repo.save(proposal);
  }

  async listByOpportunity(opportunityId: string): Promise<Proposal[]> {
    return this.repo.find({ where: { opportunityId } });
  }

  async listByExpert(expertUserId: string): Promise<Proposal[]> {
    return this.repo.find({ where: { expertUserId } });
  }
}