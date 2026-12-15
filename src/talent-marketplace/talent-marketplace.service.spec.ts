import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { TalentMarketplaceService } from './talent-marketplace.service';
import { OpportunityProvider } from './providers/opportunity.provider';
import { ProposalProvider } from './providers/proposal.provider';
import { ContractProvider } from './providers/contract.provider';
import { MilestoneProvider } from './providers/milestone.provider';
import { WalletService } from '../wallet/wallet.service';
import { CommunicationService } from '../communication/communication.service';
import { Opportunity } from './entities/opportunity.entity';
import { Proposal } from './entities/proposal.entity';
import { Contract } from './entities/contract.entity';
import { Milestone } from './entities/milestone.entity';
import { AcceptProposalDto } from './dtos/accept-proposal.dto';
import { ProposalStatus } from './enums/proposal-status.enum';
import { OpportunityStatus } from './enums/opportunity-status.enum';
import { ContractStatus } from './enums/contract-status.enum';
import { MilestoneStatus } from './enums/milestone-status.enum';
import { IpOwnershipOption } from './enums/ip-ownership-option.enum';
import { CurrencyCode } from '../wallet/enums/currency-code.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';

describe('TalentMarketplaceService', () => {
  let service: TalentMarketplaceService;
  let opportunityProvider: {
    findOwnedById: jest.Mock;
    findById: jest.Mock;
    setStatus: jest.Mock;
    getEmployerStats: jest.Mock;
  };
  let proposalProvider: {
    findById: jest.Mock;
    setStatus: jest.Mock;
    create: jest.Mock;
    withdraw: jest.Mock;
    listByOpportunity: jest.Mock;
    listByExpert: jest.Mock;
    listReceivedByEmployer: jest.Mock;
    countAcceptedByOpportunity: jest.Mock;
  };
  let contractProvider: {
    create: jest.Mock;
    findById: jest.Mock;
    setStatus: jest.Mock;
  };
  let milestoneProvider: {
    createMany: jest.Mock;
    attachEscrowHold: jest.Mock;
    findById: jest.Mock;
    submit: jest.Mock;
    approve: jest.Mock;
    dispute: jest.Mock;
    allPaid: jest.Mock;
  };
  let walletService: {
    createEscrowHold: jest.Mock;
    releaseEscrow: jest.Mock;
    disputeEscrow: jest.Mock;
    getAvailableBalance: jest.Mock;
  };
  let communicationService: {
    createWorkspaceForEntity: jest.Mock;
  };
  const transactionManager = {} as EntityManager;
  const transactionMock = jest.fn(
    (callback: (manager: EntityManager) => Promise<unknown>) =>
      callback(transactionManager),
  );
  const dataSource = {
    transaction: transactionMock,
  } as unknown as DataSource;

  const proposalId = 'proposal-1';
  const ownerId = 'employer-owner';
  const strangerId = 'employer-stranger';
  const expertUserId = 'expert-1';

  const ownerUser = {
    id: ownerId,
    displayName: 'Opportunity Owner',
    photoUrl: null,
  };
  const expertUser = {
    id: expertUserId,
    displayName: 'Proposal Expert',
    photoUrl: 'https://example.com/expert.png',
  };

  const opportunity = {
    id: 'opportunity-1',
    employerUserId: ownerId,
    employerUser: ownerUser,
    currency: CurrencyCode.USD,
    status: OpportunityStatus.OPEN,
    budgetMax: '2000.00',
    numberOfExpertsNeeded: 1,
  } as Opportunity;

  const proposal = {
    id: proposalId,
    opportunityId: opportunity.id,
    opportunity,
    expertUserId,
    expertUser,
    budget: '1000.00',
    status: ProposalStatus.SUBMITTED,
  } as Proposal;

  const dto: AcceptProposalDto = {
    scope: 'Deliver the agreed scope',
    ipOwnership: IpOwnershipOption.EMPLOYER_OWNS_ALL,
    milestones: [
      { title: 'Milestone 1', description: 'Phase one', amount: '500.00' },
      { title: 'Milestone 2', description: 'Phase two', amount: '500.00' },
    ],
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    opportunityProvider = {
      findOwnedById: jest.fn(),
      findById: jest.fn(),
      setStatus: jest.fn(),
      getEmployerStats: jest.fn(),
    };
    proposalProvider = {
      findById: jest.fn(),
      setStatus: jest.fn(),
      create: jest.fn(),
      withdraw: jest.fn(),
      listByOpportunity: jest.fn(),
      listByExpert: jest.fn(),
      listReceivedByEmployer: jest.fn(),
      countAcceptedByOpportunity: jest.fn().mockResolvedValue(1),
    };
    contractProvider = {
      create: jest.fn(),
      findById: jest.fn(),
      setStatus: jest.fn(),
    };
    milestoneProvider = {
      createMany: jest.fn(),
      attachEscrowHold: jest.fn(),
      findById: jest.fn(),
      submit: jest.fn(),
      approve: jest.fn(),
      dispute: jest.fn(),
      allPaid: jest.fn(),
    };
    walletService = {
      createEscrowHold: jest.fn(),
      releaseEscrow: jest.fn(),
      disputeEscrow: jest.fn(),
      getAvailableBalance: jest.fn().mockResolvedValue('5000.00'),
    };
    communicationService = {
      createWorkspaceForEntity: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TalentMarketplaceService,
        {
          provide: OpportunityProvider,
          useValue: opportunityProvider as Partial<OpportunityProvider>,
        },
        {
          provide: ProposalProvider,
          useValue: proposalProvider as Partial<ProposalProvider>,
        },
        {
          provide: ContractProvider,
          useValue: contractProvider as Partial<ContractProvider>,
        },
        {
          provide: MilestoneProvider,
          useValue: milestoneProvider as Partial<MilestoneProvider>,
        },
        {
          provide: WalletService,
          useValue: walletService as Partial<WalletService>,
        },
        {
          provide: CommunicationService,
          useValue: communicationService as Partial<CommunicationService>,
        },
        {
          provide: DataSource,
          useValue: dataSource,
        },
      ],
    }).compile();

    service = module.get(TalentMarketplaceService);
  });

  it('throws ForbiddenException when the caller does not own the opportunity', async () => {
    proposalProvider.findById.mockResolvedValue(proposal);
    opportunityProvider.findOwnedById.mockRejectedValue(
      new ForbiddenException('You do not own this opportunity'),
    );

    await expect(
      service.acceptProposal(proposalId, strangerId, dto),
    ).rejects.toThrow(ForbiddenException);

    expect(proposalProvider.setStatus).not.toHaveBeenCalled();
    expect(contractProvider.create).not.toHaveBeenCalled();
    expect(walletService.createEscrowHold).not.toHaveBeenCalled();
    expect(opportunityProvider.setStatus).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  describe('proposal acceptance', () => {
    const contract = {
      id: 'contract-1',
      opportunityId: opportunity.id,
      proposalId: proposal.id,
      employerUserId: ownerId,
      expertUserId,
      totalAmount: '1000.00',
      status: ContractStatus.ACTIVE,
    } as Contract;

    const milestones = [
      { id: 'milestone-1', contractId: contract.id, amount: '500.00' },
      { id: 'milestone-2', contractId: contract.id, amount: '500.00' },
    ] as Milestone[];

    const mockSuccessfulReads = (opportunityOverride = opportunity) => {
      proposalProvider.findById.mockResolvedValue(proposal);
      opportunityProvider.findOwnedById.mockResolvedValue(opportunityOverride);
      proposalProvider.setStatus.mockResolvedValue({
        ...proposal,
        status: ProposalStatus.ACCEPTED,
      });
      contractProvider.create.mockResolvedValue(contract);
      contractProvider.findById.mockResolvedValue({
        ...contract,
        employerUser: ownerUser,
        expertUser,
        milestones,
      });
      milestoneProvider.createMany.mockResolvedValue(milestones);
      milestoneProvider.attachEscrowHold.mockImplementation(
        (id: string, escrowHoldId: string) => {
          const milestone = milestones.find((m) => m.id === id);
          if (milestone) milestone.escrowHoldId = escrowHoldId;
          return Promise.resolve(milestone);
        },
      );
      walletService.createEscrowHold
        .mockResolvedValueOnce({ id: 'escrow-1' })
        .mockResolvedValueOnce({ id: 'escrow-2' });
      opportunityProvider.setStatus.mockResolvedValue({
        ...opportunityOverride,
        status: OpportunityStatus.FILLED,
      });
    };

    it('creates the contract, milestones and escrow atomically and returns milestones', async () => {
      mockSuccessfulReads();

      const result = await service.acceptProposal(proposalId, ownerId, dto);

      expect(result.milestones).toHaveLength(2);
      expect(result.milestones[0].escrowHoldId).toBe('escrow-1');
      expect(result.milestones[1].escrowHoldId).toBe('escrow-2');
      expect(opportunityProvider.findOwnedById).toHaveBeenCalledWith(
        opportunity.id,
        ownerId,
      );
      expect(opportunityProvider.findOwnedById).toHaveBeenCalledWith(
        opportunity.id,
        ownerId,
        transactionManager,
        true,
      );
      expect(proposalProvider.setStatus).toHaveBeenCalledWith(
        proposalId,
        ProposalStatus.ACCEPTED,
        [ProposalStatus.SUBMITTED, ProposalStatus.SHORTLISTED],
        transactionManager,
      );
      expect(contractProvider.create).toHaveBeenCalledWith(
        expect.objectContaining({
          opportunityId: opportunity.id,
          proposalId: proposal.id,
          employerUserId: ownerId,
          expertUserId,
          currency: CurrencyCode.USD,
          totalAmount: '1000.00',
          status: ContractStatus.ACTIVE,
        }),
        transactionManager,
      );
      expect(milestoneProvider.createMany).toHaveBeenCalledWith(
        contract.id,
        dto.milestones,
        transactionManager,
      );
      expect(walletService.createEscrowHold).toHaveBeenCalledTimes(2);
      expect(walletService.createEscrowHold).toHaveBeenCalledWith(
        expect.objectContaining({
          payerUserId: ownerId,
          payeeUserId: expertUserId,
          currency: CurrencyCode.USD,
          amount: '500.00',
        }),
        transactionManager,
      );
      expect(milestoneProvider.attachEscrowHold).toHaveBeenCalledWith(
        'milestone-1',
        'escrow-1',
        transactionManager,
      );
      expect(proposalProvider.countAcceptedByOpportunity).toHaveBeenCalledWith(
        opportunity.id,
        transactionManager,
      );
      expect(opportunityProvider.setStatus).toHaveBeenCalledWith(
        opportunity.id,
        ownerId,
        OpportunityStatus.FILLED,
        transactionManager,
      );
      expect(
        communicationService.createWorkspaceForEntity,
      ).toHaveBeenCalledWith(
        'contract',
        contract.id,
        [ownerId, expertUserId],
        transactionManager,
      );
      expect(contractProvider.findById).toHaveBeenCalledWith(
        contract.id,
        transactionManager,
        ['milestones', 'employerUser', 'expertUser'],
      );
    });

    it('rejects insufficient balance before starting any write', async () => {
      mockSuccessfulReads();
      walletService.getAvailableBalance.mockResolvedValue('999.99');

      await expect(
        service.acceptProposal(proposalId, ownerId, dto),
      ).rejects.toThrow(BadRequestException);
      expect(walletService.getAvailableBalance).toHaveBeenCalledWith(
        ownerId,
        CurrencyCode.USD,
      );

      expect(transactionMock).not.toHaveBeenCalled();
      expect(proposalProvider.setStatus).not.toHaveBeenCalled();
      expect(contractProvider.create).not.toHaveBeenCalled();
      expect(milestoneProvider.createMany).not.toHaveBeenCalled();
      expect(walletService.createEscrowHold).not.toHaveBeenCalled();
      expect(opportunityProvider.setStatus).not.toHaveBeenCalled();
      expect(
        communicationService.createWorkspaceForEntity,
      ).not.toHaveBeenCalled();
    });

    it('propagates a second milestone escrow failure from the transaction without later writes', async () => {
      mockSuccessfulReads();
      walletService.createEscrowHold
        .mockReset()
        .mockResolvedValueOnce({ id: 'escrow-1' })
        .mockRejectedValueOnce(
          new BadRequestException('Insufficient balance to fund escrow'),
        );

      await expect(
        service.acceptProposal(proposalId, ownerId, dto),
      ).rejects.toThrow(/Insufficient balance to fund escrow/);

      expect(transactionMock).toHaveBeenCalledTimes(1);
      expect(walletService.createEscrowHold).toHaveBeenCalledTimes(2);
      expect(milestoneProvider.attachEscrowHold).toHaveBeenCalledTimes(1);
      expect(
        proposalProvider.countAcceptedByOpportunity,
      ).not.toHaveBeenCalled();
      expect(opportunityProvider.setStatus).not.toHaveBeenCalled();
      expect(
        communicationService.createWorkspaceForEntity,
      ).not.toHaveBeenCalled();
    });

    it('rejects a milestone total that differs from the proposal budget with the difference', async () => {
      mockSuccessfulReads();
      const mismatched = {
        ...dto,
        milestones: [
          { ...dto.milestones[0], amount: '400.00' },
          { ...dto.milestones[1], amount: '500.00' },
        ],
      };

      await expect(
        service.acceptProposal(proposalId, ownerId, mismatched),
      ).rejects.toThrow(
        /does not match proposal budget 1000\.00 \(difference: -100\.00\)/,
      );

      expect(walletService.getAvailableBalance).not.toHaveBeenCalled();
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('rejects an empty milestone list', async () => {
      mockSuccessfulReads();

      await expect(
        service.acceptProposal(proposalId, ownerId, { ...dto, milestones: [] }),
      ).rejects.toThrow(/At least one milestone is required/);

      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('rejects non-positive milestone amounts', async () => {
      mockSuccessfulReads();
      const zeroMilestone = {
        ...dto,
        milestones: [
          { ...dto.milestones[0], amount: '0.00' },
          { ...dto.milestones[1], amount: '1000.00' },
        ],
      };

      await expect(
        service.acceptProposal(proposalId, ownerId, zeroMilestone),
      ).rejects.toThrow(/Milestone amount must be positive/);

      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('rejects a milestone total above the opportunity budget maximum', async () => {
      mockSuccessfulReads({ ...opportunity, budgetMax: '900.00' });

      await expect(
        service.acceptProposal(proposalId, ownerId, dto),
      ).rejects.toThrow(/exceeds opportunity budget maximum 900\.00/);

      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('rejects an opportunity that is no longer open', async () => {
      mockSuccessfulReads({
        ...opportunity,
        status: OpportunityStatus.CLOSED,
      });

      await expect(
        service.acceptProposal(proposalId, ownerId, dto),
      ).rejects.toThrow(/Opportunity is not open/);

      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('keeps the opportunity open until accepted experts reach numberOfExpertsNeeded', async () => {
      mockSuccessfulReads({
        ...opportunity,
        numberOfExpertsNeeded: 2,
      });
      proposalProvider.countAcceptedByOpportunity.mockResolvedValue(1);

      const result = await service.acceptProposal(proposalId, ownerId, dto);

      expect(result.milestones).toHaveLength(2);
      expect(opportunityProvider.setStatus).not.toHaveBeenCalled();
      expect(communicationService.createWorkspaceForEntity).toHaveBeenCalled();
    });
  });

  describe('milestone party checks', () => {
    const employerId = 'employer-owner';
    const expertId = 'expert-1';
    const strangerId = 'stranger-1';

    const contract = {
      id: 'contract-1',
      employerUserId: employerId,
      employerUser: ownerUser,
      expertUserId: expertId,
      expertUser,
    } as Contract;

    const milestone = {
      id: 'milestone-1',
      contractId: contract.id,
      escrowHoldId: 'escrow-1',
      status: MilestoneStatus.SUBMITTED,
    } as Milestone;

    beforeEach(() => {
      milestoneProvider.findById.mockResolvedValue(milestone);
      contractProvider.findById.mockResolvedValue(contract);
    });

    it('submit: throws ForbiddenException for a non-expert caller', async () => {
      await expect(
        service.submitMilestone(milestone.id, strangerId, ['url']),
      ).rejects.toThrow(ForbiddenException);

      expect(milestoneProvider.submit).not.toHaveBeenCalled();
    });

    it('submit: allows the contract expert', async () => {
      milestoneProvider.submit.mockResolvedValue({
        ...milestone,
        status: MilestoneStatus.SUBMITTED,
      });

      const result = await service.submitMilestone(milestone.id, expertId, [
        'url',
      ]);

      expect(milestoneProvider.submit).toHaveBeenCalledWith(milestone.id, [
        'url',
      ]);
      expect(result.status).toBe(MilestoneStatus.SUBMITTED);
    });

    it('approve: throws ForbiddenException for a stranger and does not release escrow', async () => {
      await expect(
        service.approveMilestone(milestone.id, strangerId),
      ).rejects.toThrow(ForbiddenException);

      expect(milestoneProvider.approve).not.toHaveBeenCalled();
      expect(walletService.releaseEscrow).not.toHaveBeenCalled();
    });

    it('approve: throws ForbiddenException for the expert', async () => {
      await expect(
        service.approveMilestone(milestone.id, expertId),
      ).rejects.toThrow(ForbiddenException);

      expect(milestoneProvider.approve).not.toHaveBeenCalled();
    });

    it('approve: employer approves, releasing escrow and completing the contract when all milestones are paid', async () => {
      milestoneProvider.approve.mockResolvedValue({
        ...milestone,
        status: MilestoneStatus.PAID,
      });
      milestoneProvider.allPaid.mockResolvedValue(true);

      const result = await service.approveMilestone(milestone.id, employerId);

      expect(milestoneProvider.approve).toHaveBeenCalledWith(milestone.id);
      expect(walletService.releaseEscrow).toHaveBeenCalledWith(
        'escrow-1',
        EscrowReleaseTrigger.EMPLOYER_CONFIRMED,
      );
      expect(contractProvider.setStatus).toHaveBeenCalledWith(
        contract.id,
        ContractStatus.COMPLETED,
      );
      expect(result.status).toBe(MilestoneStatus.PAID);
    });

    it('dispute: throws ForbiddenException for a stranger', async () => {
      await expect(
        service.disputeMilestone(milestone.id, strangerId),
      ).rejects.toThrow(ForbiddenException);

      expect(milestoneProvider.dispute).not.toHaveBeenCalled();
    });

    it('dispute: allows either the employer or the expert', async () => {
      milestoneProvider.dispute.mockResolvedValue({
        ...milestone,
        status: MilestoneStatus.DISPUTED,
      });

      const byExpert = await service.disputeMilestone(milestone.id, expertId);
      expect(byExpert.status).toBe(MilestoneStatus.DISPUTED);

      const byEmployer = await service.disputeMilestone(
        milestone.id,
        employerId,
      );
      expect(byEmployer.status).toBe(MilestoneStatus.DISPUTED);
      expect(milestoneProvider.dispute).toHaveBeenCalledTimes(2);
    });
  });

  describe('proposal ownership checks', () => {
    const employerId = 'employer-owner';
    const strangerId = 'stranger-1';

    const ownedOpportunity = {
      id: 'opportunity-1',
      employerUserId: employerId,
      employerUser: ownerUser,
    } as Opportunity;

    const ownedProposal = {
      id: 'proposal-1',
      opportunityId: ownedOpportunity.id,
      opportunity: ownedOpportunity,
      expertUserId: 'expert-1',
      expertUser,
      status: ProposalStatus.SUBMITTED,
    } as Proposal;

    beforeEach(() => {
      proposalProvider.findById.mockResolvedValue(ownedProposal);
      opportunityProvider.findOwnedById.mockResolvedValue(ownedOpportunity);
    });

    it('listProposalsForOpportunity: throws ForbiddenException for a non-owner and does not list', async () => {
      opportunityProvider.findOwnedById.mockRejectedValue(
        new ForbiddenException('You do not own this opportunity'),
      );

      await expect(
        service.listProposalsForOpportunity(ownedOpportunity.id, strangerId),
      ).rejects.toThrow(ForbiddenException);

      expect(proposalProvider.listByOpportunity).not.toHaveBeenCalled();
    });

    it('listProposalsForOpportunity: returns proposals for the owner', async () => {
      proposalProvider.listByOpportunity.mockResolvedValue([ownedProposal]);

      const result = await service.listProposalsForOpportunity(
        ownedOpportunity.id,
        employerId,
      );

      expect(opportunityProvider.findOwnedById).toHaveBeenCalledWith(
        ownedOpportunity.id,
        employerId,
      );
      expect(proposalProvider.listByOpportunity).toHaveBeenCalledWith(
        ownedOpportunity.id,
      );
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: ownedProposal.id,
        status: ownedProposal.status,
        expertUser: {
          id: expertUser.id,
          displayName: expertUser.displayName,
          photoUrl: expertUser.photoUrl,
        },
        opportunity: { id: ownedOpportunity.id },
      });
    });

    it('shortlistProposal: throws ForbiddenException for a non-owner', async () => {
      opportunityProvider.findOwnedById.mockRejectedValue(
        new ForbiddenException('You do not own this opportunity'),
      );

      await expect(
        service.shortlistProposal(ownedProposal.id, strangerId),
      ).rejects.toThrow(ForbiddenException);

      expect(proposalProvider.setStatus).not.toHaveBeenCalled();
    });

    it('shortlistProposal: owner shortlists a submitted proposal', async () => {
      proposalProvider.setStatus.mockResolvedValue({
        ...ownedProposal,
        status: ProposalStatus.SHORTLISTED,
      });

      const result = await service.shortlistProposal(
        ownedProposal.id,
        employerId,
      );

      expect(proposalProvider.setStatus).toHaveBeenCalledWith(
        ownedProposal.id,
        ProposalStatus.SHORTLISTED,
        [ProposalStatus.SUBMITTED],
      );
      expect(result.status).toBe(ProposalStatus.SHORTLISTED);
    });

    it('rejectProposal: throws ForbiddenException for a non-owner', async () => {
      opportunityProvider.findOwnedById.mockRejectedValue(
        new ForbiddenException('You do not own this opportunity'),
      );

      await expect(
        service.rejectProposal(ownedProposal.id, strangerId),
      ).rejects.toThrow(ForbiddenException);

      expect(proposalProvider.setStatus).not.toHaveBeenCalled();
    });

    it('rejectProposal: owner rejects a submitted proposal', async () => {
      proposalProvider.setStatus.mockResolvedValue({
        ...ownedProposal,
        status: ProposalStatus.REJECTED,
      });

      const result = await service.rejectProposal(ownedProposal.id, employerId);

      expect(proposalProvider.setStatus).toHaveBeenCalledWith(
        ownedProposal.id,
        ProposalStatus.REJECTED,
        [ProposalStatus.SUBMITTED, ProposalStatus.SHORTLISTED],
      );
      expect(result.status).toBe(ProposalStatus.REJECTED);
    });

    it('requestProposalRevision: throws ForbiddenException for a non-owner', async () => {
      opportunityProvider.findOwnedById.mockRejectedValue(
        new ForbiddenException('You do not own this opportunity'),
      );

      await expect(
        service.requestProposalRevision(ownedProposal.id, strangerId),
      ).rejects.toThrow(ForbiddenException);

      expect(proposalProvider.setStatus).not.toHaveBeenCalled();
    });

    it('requestProposalRevision: owner requests a revision on a submitted proposal', async () => {
      proposalProvider.setStatus.mockResolvedValue({
        ...ownedProposal,
        status: ProposalStatus.REVISION_REQUESTED,
      });

      const result = await service.requestProposalRevision(
        ownedProposal.id,
        employerId,
      );

      expect(proposalProvider.setStatus).toHaveBeenCalledWith(
        ownedProposal.id,
        ProposalStatus.REVISION_REQUESTED,
        [ProposalStatus.SUBMITTED, ProposalStatus.SHORTLISTED],
      );
      expect(result.status).toBe(ProposalStatus.REVISION_REQUESTED);
    });
  });

  describe('employer proposals and opportunity stats', () => {
    const createProposalDto = {
      coverLetter: 'I can help',
      technicalApproach: 'Build and test',
      budget: '1000.00',
      proposedMilestones: [],
    };

    it('returns received proposals with pagination metadata and mapped DTOs', async () => {
      proposalProvider.listReceivedByEmployer.mockResolvedValue({
        items: [proposal],
        total: 1,
        page: 2,
        limit: 10,
        pages: 1,
      });

      const result = await service.listReceivedProposals(ownerId, {
        status: ProposalStatus.SUBMITTED,
        opportunityId: opportunity.id,
        page: 2,
        limit: 10,
      });

      expect(proposalProvider.listReceivedByEmployer).toHaveBeenCalledWith(
        ownerId,
        {
          status: ProposalStatus.SUBMITTED,
          opportunityId: opportunity.id,
          page: 2,
          limit: 10,
        },
      );
      expect(result).toMatchObject({
        total: 1,
        page: 2,
        limit: 10,
        pages: 1,
      });
      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toMatchObject({
        id: proposalId,
        expertUser: {
          id: expertUserId,
          displayName: expertUser.displayName,
        },
        opportunity: { id: opportunity.id },
      });
    });

    it('defaults received proposal pagination to page 1 and limit 20', async () => {
      proposalProvider.listReceivedByEmployer.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        pages: 1,
      });

      await service.listReceivedProposals(ownerId, {});

      expect(proposalProvider.listReceivedByEmployer).toHaveBeenCalledWith(
        ownerId,
        {
          status: undefined,
          opportunityId: undefined,
          page: 1,
          limit: 20,
        },
      );
    });

    it('allows the opportunity owner and proposal author to view a proposal', async () => {
      proposalProvider.findById.mockResolvedValue(proposal);

      await expect(
        service.getProposal(proposalId, ownerId),
      ).resolves.toMatchObject({ id: proposalId });
      await expect(
        service.getProposal(proposalId, expertUserId),
      ).resolves.toMatchObject({ id: proposalId });
      expect(proposalProvider.findById).toHaveBeenCalledTimes(2);
    });

    it('rejects unrelated users viewing a proposal', async () => {
      proposalProvider.findById.mockResolvedValue(proposal);

      await expect(service.getProposal(proposalId, strangerId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns employer opportunity stats from the provider', async () => {
      const stats = {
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
      };
      opportunityProvider.getEmployerStats.mockResolvedValue(stats);

      await expect(service.getMyOpportunityStats(ownerId)).resolves.toEqual(
        stats,
      );
      expect(opportunityProvider.getEmployerStats).toHaveBeenCalledWith(
        ownerId,
      );
    });

    it('blocks an employer from proposing to their own opportunity', async () => {
      opportunityProvider.findById.mockResolvedValue(opportunity);

      await expect(
        service.submitProposal(opportunity.id, ownerId, createProposalDto),
      ).rejects.toThrow(ForbiddenException);
      expect(proposalProvider.create).not.toHaveBeenCalled();
    });

    it('blocks proposals on opportunities that are not open', async () => {
      opportunityProvider.findById.mockResolvedValue({
        ...opportunity,
        status: OpportunityStatus.CLOSED,
      });

      await expect(
        service.submitProposal(opportunity.id, expertUserId, createProposalDto),
      ).rejects.toThrow(BadRequestException);
      expect(proposalProvider.create).not.toHaveBeenCalled();
    });

    it('creates a proposal on an open opportunity owned by someone else', async () => {
      opportunityProvider.findById.mockResolvedValue(opportunity);
      proposalProvider.create.mockResolvedValue(proposal);

      const result = await service.submitProposal(
        opportunity.id,
        expertUserId,
        createProposalDto,
      );

      expect(proposalProvider.create).toHaveBeenCalledWith(
        opportunity.id,
        expertUserId,
        createProposalDto,
      );
      expect(result).toMatchObject({
        id: proposalId,
        status: ProposalStatus.SUBMITTED,
      });
    });

    it('propagates a duplicate proposal conflict', async () => {
      opportunityProvider.findById.mockResolvedValue(opportunity);
      proposalProvider.create.mockRejectedValue(
        new ConflictException(
          'You have already submitted a proposal for this opportunity',
        ),
      );

      await expect(
        service.submitProposal(opportunity.id, expertUserId, createProposalDto),
      ).rejects.toThrow(ConflictException);
    });
  });
});
