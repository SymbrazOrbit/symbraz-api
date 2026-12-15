import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { ProposalProvider } from './proposal.provider';
import { Proposal } from '../entities/proposal.entity';
import { ProposalStatus } from '../enums/proposal-status.enum';
import { CreateProposalDto } from '../dtos/create-proposal.dto';

describe('ProposalProvider', () => {
  let provider: ProposalProvider;

  const repo = {
    findOne: jest.fn(),
    find: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const dto: CreateProposalDto = {
    coverLetter: 'I can help',
    technicalApproach: 'Build and test',
    budget: '1000.00',
    proposedMilestones: [],
  };

  const makeProposal = (overrides: Partial<Proposal> = {}): Proposal =>
    ({
      id: 'proposal-1',
      opportunityId: 'opportunity-1',
      expertUserId: 'expert-1',
      status: ProposalStatus.SUBMITTED,
      ...overrides,
    }) as Proposal;

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.create.mockImplementation((input: Partial<Proposal>) => input);
    repo.save.mockImplementation((input: Proposal) => Promise.resolve(input));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProposalProvider,
        { provide: getRepositoryToken(Proposal), useValue: repo },
      ],
    }).compile();

    provider = module.get(ProposalProvider);
  });

  it('rejects a duplicate active proposal for the same expert and opportunity', async () => {
    repo.findOne.mockResolvedValue(makeProposal());

    await expect(
      provider.create('opportunity-1', 'expert-1', dto),
    ).rejects.toThrow(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('maps a concurrent unique constraint violation to a conflict', async () => {
    repo.findOne.mockResolvedValue(null);
    repo.save.mockRejectedValue(
      new QueryFailedError('duplicate key', [], { code: '23505' }),
    );

    await expect(
      provider.create('opportunity-1', 'expert-1', dto),
    ).rejects.toThrow(ConflictException);
  });

  it.each([
    ProposalStatus.SUBMITTED,
    ProposalStatus.SHORTLISTED,
    ProposalStatus.REVISION_REQUESTED,
  ])('withdraws a %s proposal', async (status) => {
    const proposal = makeProposal({ status });
    repo.findOne.mockResolvedValue(proposal);

    const result = await provider.withdraw(proposal.id, proposal.expertUserId);

    expect(result.status).toBe(ProposalStatus.WITHDRAWN);
    expect(repo.save).toHaveBeenCalledWith(proposal);
  });

  it.each([
    ProposalStatus.ACCEPTED,
    ProposalStatus.REJECTED,
    ProposalStatus.WITHDRAWN,
  ])('rejects withdrawing a %s proposal', async (status) => {
    const proposal = makeProposal({ status });
    repo.findOne.mockResolvedValue(proposal);

    await expect(
      provider.withdraw(proposal.id, proposal.expertUserId),
    ).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('rejects withdrawal by someone other than the proposal author', async () => {
    const proposal = makeProposal();
    repo.findOne.mockResolvedValue(proposal);

    await expect(
      provider.withdraw(proposal.id, 'another-user'),
    ).rejects.toThrow(ForbiddenException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('lists proposals received by an employer with filters and pagination', async () => {
    const queryBuilder: Record<string, jest.Mock> = {};
    for (const method of [
      'innerJoinAndSelect',
      'where',
      'andWhere',
      'orderBy',
      'skip',
      'take',
    ]) {
      queryBuilder[method] = jest.fn(() => queryBuilder);
    }
    queryBuilder.getManyAndCount = jest
      .fn()
      .mockResolvedValue([[makeProposal()], 21]);
    repo.createQueryBuilder.mockReturnValue(queryBuilder);

    const result = await provider.listReceivedByEmployer('employer-1', {
      status: ProposalStatus.SUBMITTED,
      opportunityId: 'opportunity-1',
      page: 2,
      limit: 10,
    });

    expect(repo.createQueryBuilder).toHaveBeenCalledWith('proposal');
    expect(queryBuilder.innerJoinAndSelect).toHaveBeenCalledWith(
      'proposal.opportunity',
      'opportunity',
    );
    expect(queryBuilder.where).toHaveBeenCalledWith(
      'opportunity.employer_user_id = :employerUserId',
      { employerUserId: 'employer-1' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'proposal.status = :status',
      { status: ProposalStatus.SUBMITTED },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'proposal.opportunity_id = :opportunityId',
      { opportunityId: 'opportunity-1' },
    );
    expect(queryBuilder.skip).toHaveBeenCalledWith(10);
    expect(queryBuilder.take).toHaveBeenCalledWith(10);
    expect(result).toMatchObject({
      total: 21,
      page: 2,
      limit: 10,
      pages: 3,
    });
    expect(result.items).toHaveLength(1);
  });
});
