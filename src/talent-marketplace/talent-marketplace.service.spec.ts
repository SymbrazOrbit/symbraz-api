import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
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
    setStatus: jest.Mock;
  };
  let proposalProvider: {
    findById: jest.Mock;
    setStatus: jest.Mock;
    listByOpportunity: jest.Mock;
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
  };

  const proposalId = 'proposal-1';
  const ownerId = 'employer-owner';
  const strangerId = 'employer-stranger';
  const expertUserId = 'expert-1';

  const opportunity = {
    id: 'opportunity-1',
    employerUserId: ownerId,
    currency: CurrencyCode.USD,
    status: OpportunityStatus.OPEN,
  } as Opportunity;

  const proposal = {
    id: proposalId,
    opportunityId: opportunity.id,
    expertUserId,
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
    opportunityProvider = {
      findOwnedById: jest.fn(),
      setStatus: jest.fn(),
    };
    proposalProvider = {
      findById: jest.fn(),
      setStatus: jest.fn(),
      listByOpportunity: jest.fn(),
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
          useValue: {
            createWorkspaceForEntity: jest.fn(),
          } as Partial<CommunicationService>,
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
  });

  it('creates the contract, milestones and escrow when the owner accepts', async () => {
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

    proposalProvider.findById.mockResolvedValue(proposal);
    opportunityProvider.findOwnedById.mockResolvedValue(opportunity);
    proposalProvider.setStatus.mockResolvedValue({
      ...proposal,
      status: ProposalStatus.ACCEPTED,
    });
    contractProvider.create.mockResolvedValue(contract);
    milestoneProvider.createMany.mockResolvedValue(milestones);
    milestoneProvider.attachEscrowHold.mockResolvedValue(milestones[0]);
    walletService.createEscrowHold.mockResolvedValue({
      id: 'escrow-1',
    });
    opportunityProvider.setStatus.mockResolvedValue({
      ...opportunity,
      status: OpportunityStatus.FILLED,
    });

    const result = await service.acceptProposal(proposalId, ownerId, dto);

    expect(result).toBe(contract);
    expect(opportunityProvider.findOwnedById).toHaveBeenCalledWith(
      opportunity.id,
      ownerId,
    );
    expect(proposalProvider.setStatus).toHaveBeenCalledWith(
      proposalId,
      ProposalStatus.ACCEPTED,
      [ProposalStatus.SUBMITTED, ProposalStatus.SHORTLISTED],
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
    );
    expect(walletService.createEscrowHold).toHaveBeenCalledTimes(2);
    expect(opportunityProvider.setStatus).toHaveBeenCalledWith(
      opportunity.id,
      ownerId,
      OpportunityStatus.FILLED,
    );
  });

  describe('milestone party checks', () => {
    const employerId = 'employer-owner';
    const expertId = 'expert-1';
    const strangerId = 'stranger-1';

    const contract = {
      id: 'contract-1',
      employerUserId: employerId,
      expertUserId: expertId,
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

      const result = await service.submitMilestone(milestone.id, expertId, ['url']);

      expect(milestoneProvider.submit).toHaveBeenCalledWith(milestone.id, ['url']);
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

      const byEmployer = await service.disputeMilestone(milestone.id, employerId);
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
    } as Opportunity;

    const ownedProposal = {
      id: 'proposal-1',
      opportunityId: ownedOpportunity.id,
      expertUserId: 'expert-1',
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
      expect(result).toEqual([ownedProposal]);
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

      const result = await service.shortlistProposal(ownedProposal.id, employerId);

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
});
