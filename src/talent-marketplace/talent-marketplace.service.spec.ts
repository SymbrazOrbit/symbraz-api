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
import { IpOwnershipOption } from './enums/ip-ownership-option.enum';
import { CurrencyCode } from '../wallet/enums/currency-code.enum';

describe('TalentMarketplaceService.acceptProposal', () => {
  let service: TalentMarketplaceService;
  let opportunityProvider: {
    findOwnedById: jest.Mock;
    setStatus: jest.Mock;
  };
  let proposalProvider: {
    findById: jest.Mock;
    setStatus: jest.Mock;
  };
  let contractProvider: { create: jest.Mock };
  let milestoneProvider: {
    createMany: jest.Mock;
    attachEscrowHold: jest.Mock;
  };
  let walletService: { createEscrowHold: jest.Mock };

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
    };
    contractProvider = { create: jest.fn() };
    milestoneProvider = {
      createMany: jest.fn(),
      attachEscrowHold: jest.fn(),
    };
    walletService = { createEscrowHold: jest.fn() };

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
});
