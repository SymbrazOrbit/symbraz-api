import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OpportunityProvider } from './opportunity.provider';
import { Opportunity } from '../entities/opportunity.entity';
import { ProposalStatus } from '../enums/proposal-status.enum';

describe('OpportunityProvider employer stats', () => {
  let provider: OpportunityProvider;

  const queryBuilder: Record<string, jest.Mock> = {};
  for (const method of [
    'leftJoin',
    'select',
    'addSelect',
    'where',
    'setParameters',
    'setParameter',
  ]) {
    queryBuilder[method] = jest.fn(() => queryBuilder);
  }
  queryBuilder.getRawOne = jest.fn();

  const repo = {
    createQueryBuilder: jest.fn(() => queryBuilder),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OpportunityProvider,
        { provide: getRepositoryToken(Opportunity), useValue: repo },
      ],
    }).compile();

    provider = module.get(OpportunityProvider);
  });

  it('returns employer opportunity and proposal counts from one query', async () => {
    queryBuilder.getRawOne.mockResolvedValue({
      openPositions: '2',
      filled: '1',
      totalProposals: '4',
      proposalStatus0: '2',
      proposalStatus1: '1',
      proposalStatus2: '1',
      proposalStatus3: '0',
      proposalStatus4: null,
    });

    const result = await provider.getEmployerStats('employer-1');

    expect(repo.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(repo.createQueryBuilder).toHaveBeenCalledWith('o');
    expect(queryBuilder.getRawOne).toHaveBeenCalledTimes(1);
    expect(queryBuilder.where).toHaveBeenCalledWith(
      'o.employer_user_id = :employerUserId',
      { employerUserId: 'employer-1' },
    );
    expect(queryBuilder.addSelect).toHaveBeenCalledWith(
      `COUNT(p.id) FILTER (WHERE p.status = :status0)`,
      'proposalStatus0',
    );
    expect(queryBuilder.setParameter).toHaveBeenCalledWith(
      'status0',
      ProposalStatus.SUBMITTED,
    );
    expect(result).toEqual({
      openPositions: 2,
      filled: 1,
      totalProposals: 4,
      proposalsByStatus: {
        submitted: 2,
        shortlisted: 1,
        accepted: 1,
        rejected: 0,
        revision_requested: 0,
        withdrawn: 0,
      },
    });
  });

  it('returns zero counts when the database returns no row', async () => {
    queryBuilder.getRawOne.mockResolvedValue(undefined);

    const result = await provider.getEmployerStats('employer-1');

    expect(result).toEqual({
      openPositions: 0,
      filled: 0,
      totalProposals: 0,
      proposalsByStatus: {
        submitted: 0,
        shortlisted: 0,
        accepted: 0,
        rejected: 0,
        revision_requested: 0,
        withdrawn: 0,
      },
    });
  });
});
