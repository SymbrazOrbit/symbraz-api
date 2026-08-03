import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException } from '@nestjs/common';
import { MilestoneProvider } from './milestone.provider';
import { Milestone } from '../entities/milestone.entity';
import { MilestoneStatus } from '../enums/milestone-status.enum';

describe('MilestoneProvider resolveDispute', () => {
  let provider: MilestoneProvider;

  const repo = {
    findOne: jest.fn<(options: object) => Promise<Milestone | null>>(),
    save: jest.fn<(milestone: Milestone) => Promise<Milestone>>(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.save.mockImplementation((milestoneToSave: Milestone) =>
      Promise.resolve(milestoneToSave),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MilestoneProvider,
        { provide: getRepositoryToken(Milestone), useValue: repo },
      ],
    }).compile();

    provider = module.get(MilestoneProvider);
  });

  function milestone(overrides: Partial<Milestone> = {}): Milestone {
    return {
      id: 'milestone-1',
      contractId: 'contract-1',
      status: MilestoneStatus.DISPUTED,
      ...overrides,
    } as Milestone;
  }

  it('marks a disputed milestone paid when escrow is released to the expert', async () => {
    const current = milestone();
    repo.findOne.mockResolvedValue(current);

    const result = await provider.resolveDispute(
      'milestone-1',
      MilestoneStatus.PAID,
    );

    expect(result.status).toBe(MilestoneStatus.PAID);
    expect(result.approvedAt).toBeInstanceOf(Date);
    expect(repo.save).toHaveBeenCalledWith(current);
  });

  it('cancels a disputed milestone when escrow is refunded to the payer', async () => {
    const current = milestone();
    repo.findOne.mockResolvedValue(current);

    const result = await provider.resolveDispute(
      'milestone-1',
      MilestoneStatus.CANCELLED,
    );

    expect(result.status).toBe(MilestoneStatus.CANCELLED);
    expect(repo.save).toHaveBeenCalledWith(current);
  });

  it('rejects a target status that is not a resolution outcome', async () => {
    repo.findOne.mockResolvedValue(milestone());

    await expect(
      provider.resolveDispute('milestone-1', MilestoneStatus.SUBMITTED),
    ).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('is a no-op when the milestone already has the target status', async () => {
    const current = milestone({ status: MilestoneStatus.PAID });
    repo.findOne.mockResolvedValue(current);

    const result = await provider.resolveDispute(
      'milestone-1',
      MilestoneStatus.PAID,
    );

    expect(result.status).toBe(MilestoneStatus.PAID);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('refuses to regress a paid milestone to CANCELLED', async () => {
    repo.findOne.mockResolvedValue(milestone({ status: MilestoneStatus.PAID }));

    await expect(
      provider.resolveDispute('milestone-1', MilestoneStatus.CANCELLED),
    ).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('propagates when the milestone is not found', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      provider.resolveDispute('missing-milestone', MilestoneStatus.PAID),
    ).rejects.toThrow('Milestone not found');
    expect(repo.save).not.toHaveBeenCalled();
  });
});
