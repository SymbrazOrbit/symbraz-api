import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { MoneyUtil } from '../common/utils/money.util';
import { OpportunityProvider } from './providers/opportunity.provider';
import { ProposalProvider } from './providers/proposal.provider';
import { ContractProvider } from './providers/contract.provider';
import { MilestoneProvider } from './providers/milestone.provider';
import { WalletService } from '../wallet/wallet.service';
import { CommunicationService } from '../communication/communication.service';
import { CreateOpportunityDto } from './dtos/create-opportunity.dto';
import { UpdateOpportunityDto } from './dtos/update-opportunity.dto';
import { CreateProposalDto } from './dtos/create-proposal.dto';
import { AcceptProposalDto } from './dtos/accept-proposal.dto';
import { OpportunityStatus } from './enums/opportunity-status.enum';
import { ProposalStatus } from './enums/proposal-status.enum';
import { ContractStatus } from './enums/contract-status.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';
import { Contract } from './entities/contract.entity';
import { MilestoneStatus } from './enums/milestone-status.enum';

const DEFAULT_COMMISSION_PERCENT = 10; // TODO: Admin-configurable, see Learning Marketplace note

@Injectable()
export class TalentMarketplaceService {
  constructor(
    private readonly opportunityProvider: OpportunityProvider,
    private readonly proposalProvider: ProposalProvider,
    private readonly contractProvider: ContractProvider,
    private readonly milestoneProvider: MilestoneProvider,
    private readonly walletService: WalletService,
    private readonly communicationService: CommunicationService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  createOpportunity(employerUserId: string, dto: CreateOpportunityDto) {
    return this.opportunityProvider.create(employerUserId, dto);
  }
  updateOpportunity(
    id: string,
    employerUserId: string,
    dto: UpdateOpportunityDto,
  ) {
    return this.opportunityProvider.update(id, employerUserId, dto);
  }
  publishOpportunity(id: string, employerUserId: string) {
    return this.opportunityProvider.setStatus(
      id,
      employerUserId,
      OpportunityStatus.OPEN,
    );
  }
  closeOpportunity(id: string, employerUserId: string) {
    return this.opportunityProvider.setStatus(
      id,
      employerUserId,
      OpportunityStatus.CLOSED,
    );
  }
  getOpportunity(id: string) {
    return this.opportunityProvider.findById(id);
  }
  listMyOpportunities(employerUserId: string) {
    return this.opportunityProvider.listByEmployer(employerUserId);
  }
  searchOpportunities(filters: {
    skill?: string;
    industry?: string;
    type?: string;
  }) {
    return this.opportunityProvider.search(filters);
  }

  submitProposal(
    opportunityId: string,
    expertUserId: string,
    dto: CreateProposalDto,
  ) {
    return this.proposalProvider.create(opportunityId, expertUserId, dto);
  }
  async shortlistProposal(id: string, callerUserId: string) {
    await this.assertProposalEmployer(id, callerUserId);
    return this.proposalProvider.setStatus(id, ProposalStatus.SHORTLISTED, [
      ProposalStatus.SUBMITTED,
    ]);
  }
  async rejectProposal(id: string, callerUserId: string) {
    await this.assertProposalEmployer(id, callerUserId);
    return this.proposalProvider.setStatus(id, ProposalStatus.REJECTED, [
      ProposalStatus.SUBMITTED,
      ProposalStatus.SHORTLISTED,
    ]);
  }
  async requestProposalRevision(id: string, callerUserId: string) {
    await this.assertProposalEmployer(id, callerUserId);
    return this.proposalProvider.setStatus(
      id,
      ProposalStatus.REVISION_REQUESTED,
      [ProposalStatus.SUBMITTED, ProposalStatus.SHORTLISTED],
    );
  }
  withdrawProposal(id: string, expertUserId: string) {
    return this.proposalProvider.withdraw(id, expertUserId);
  }
  async listProposalsForOpportunity(
    opportunityId: string,
    callerUserId: string,
  ) {
    await this.opportunityProvider.findOwnedById(opportunityId, callerUserId);
    return this.proposalProvider.listByOpportunity(opportunityId);
  }
  listMyProposals(expertUserId: string) {
    return this.proposalProvider.listByExpert(expertUserId);
  }

  /**
   * Accept flow (FRD section 9): shortlist -> interview -> negotiate ->
   * contract generated -> escrow funded -> project begins. Interview/
   * negotiate are conversational, not modeled as entities here. Escrow is
   * funded per milestone, all at once, at acceptance time.
   *
   * Only the employer who owns the opportunity may accept a proposal,
   * otherwise a ForbiddenException is thrown and no side effects occur.
   * All writes for an accepted proposal execute in one transaction.
   */
  async acceptProposal(
    proposalId: string,
    employerUserId: string,
    dto: AcceptProposalDto,
  ): Promise<Contract> {
    const proposal = await this.proposalProvider.findById(proposalId);
    const opportunity = await this.opportunityProvider.findOwnedById(
      proposal.opportunityId,
      employerUserId,
    );

    const totalAmount = this.validateProposalAcceptance(
      dto,
      proposal,
      opportunity,
    );

    const availableBalance = await this.walletService.getAvailableBalance(
      employerUserId,
      opportunity.currency,
    );
    if (!MoneyUtil.isGreaterThanOrEqual(availableBalance, totalAmount)) {
      throw new BadRequestException(
        `Insufficient balance to fund escrow total ${totalAmount} ${opportunity.currency}. ` +
          `Available balance: ${availableBalance} ${opportunity.currency}`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const lockedOpportunity = await this.opportunityProvider.findOwnedById(
        opportunity.id,
        employerUserId,
        manager,
        true,
      );
      if (lockedOpportunity.status !== OpportunityStatus.OPEN) {
        throw new BadRequestException('Opportunity is not open');
      }

      const acceptedProposal = await this.proposalProvider.setStatus(
        proposalId,
        ProposalStatus.ACCEPTED,
        [ProposalStatus.SUBMITTED, ProposalStatus.SHORTLISTED],
        manager,
      );

      const contract = await this.contractProvider.create(
        {
          opportunityId: lockedOpportunity.id,
          proposalId: proposal.id,
          employerUserId,
          expertUserId: acceptedProposal.expertUserId,
          scope: dto.scope,
          ipOwnership: dto.ipOwnership,
          currency: lockedOpportunity.currency,
          totalAmount,
          status: ContractStatus.ACTIVE,
        },
        manager,
      );

      const milestones = await this.milestoneProvider.createMany(
        contract.id,
        dto.milestones,
        manager,
      );

      for (const milestone of milestones) {
        const hold = await this.walletService.createEscrowHold(
          {
            payerUserId: employerUserId,
            payeeUserId: acceptedProposal.expertUserId,
            currency: lockedOpportunity.currency,
            amount: milestone.amount,
            commissionPercent: DEFAULT_COMMISSION_PERCENT,
            relatedEntityType: 'milestone',
            relatedEntityId: milestone.id,
          },
          manager,
        );
        await this.milestoneProvider.attachEscrowHold(
          milestone.id,
          hold.id,
          manager,
        );
        milestone.escrowHoldId = hold.id;
      }

      const acceptedCount =
        await this.proposalProvider.countAcceptedByOpportunity(
          lockedOpportunity.id,
          manager,
        );
      const expertsNeeded = lockedOpportunity.numberOfExpertsNeeded ?? 1;
      if (acceptedCount >= expertsNeeded) {
        await this.opportunityProvider.setStatus(
          lockedOpportunity.id,
          employerUserId,
          OpportunityStatus.FILLED,
          manager,
        );
      }

      await this.communicationService.createWorkspaceForEntity(
        'contract',
        contract.id,
        [employerUserId, acceptedProposal.expertUserId],
        manager,
      );

      const loadedContract = await this.contractProvider.findById(
        contract.id,
        manager,
        ['milestones'],
      );
      if (loadedContract) {
        if (!loadedContract.milestones?.length) {
          loadedContract.milestones = milestones;
        }
        return loadedContract;
      }

      contract.milestones = milestones;
      return contract;
    });
  }

  private validateProposalAcceptance(
    dto: AcceptProposalDto,
    proposal: { budget: string },
    opportunity: {
      status: OpportunityStatus;
      budgetMax?: string | null;
    },
  ): string {
    if (!dto.milestones?.length) {
      throw new BadRequestException('At least one milestone is required');
    }

    if (opportunity.status !== OpportunityStatus.OPEN) {
      throw new BadRequestException('Opportunity is not open');
    }

    let totalAmount = '0.00';
    for (const milestone of dto.milestones) {
      if (!MoneyUtil.isPositive(milestone.amount)) {
        throw new BadRequestException(
          `Milestone amount must be positive for "${milestone.title}"`,
        );
      }
      totalAmount = MoneyUtil.add(totalAmount, milestone.amount);
    }

    if (!MoneyUtil.equals(totalAmount, proposal.budget)) {
      const difference = MoneyUtil.subtract(totalAmount, proposal.budget);
      throw new BadRequestException(
        `Milestone total ${totalAmount} does not match proposal budget ${proposal.budget}` +
          ` (difference: ${difference})`,
      );
    }

    if (
      opportunity.budgetMax &&
      MoneyUtil.isGreaterThan(totalAmount, opportunity.budgetMax)
    ) {
      throw new BadRequestException(
        `Milestone total ${totalAmount} exceeds opportunity budget maximum ${opportunity.budgetMax}`,
      );
    }

    return totalAmount;
  }

  getContract(id: string) {
    return this.contractProvider.findById(id);
  }
  listMyContracts(userId: string) {
    return this.contractProvider.listForUser(userId);
  }
  listMilestones(contractId: string) {
    return this.milestoneProvider.listByContract(contractId);
  }

  async submitMilestone(
    id: string,
    callerUserId: string,
    deliverableUrls?: string[],
  ) {
    await this.assertMilestoneParty(
      id,
      callerUserId,
      (contract) => contract.expertUserId === callerUserId,
      'Only the contract expert can submit a milestone',
    );
    return this.milestoneProvider.submit(id, deliverableUrls ?? []);
  }

  async approveMilestone(id: string, callerUserId: string) {
    await this.assertMilestoneParty(
      id,
      callerUserId,
      (contract) => contract.employerUserId === callerUserId,
      'Only the contract employer can approve a milestone',
    );

    const milestone = await this.milestoneProvider.approve(id);

    if (milestone.escrowHoldId) {
      await this.walletService.releaseEscrow(
        milestone.escrowHoldId,
        EscrowReleaseTrigger.EMPLOYER_CONFIRMED,
      );
    }

    if (await this.milestoneProvider.allPaid(milestone.contractId)) {
      await this.contractProvider.setStatus(
        milestone.contractId,
        ContractStatus.COMPLETED,
      );
    }

    return milestone;
  }

  async disputeMilestone(id: string, callerUserId: string) {
    await this.assertMilestoneParty(
      id,
      callerUserId,
      (contract) =>
        contract.employerUserId === callerUserId ||
        contract.expertUserId === callerUserId,
      'You are not a party to this contract',
    );

    const milestone = await this.milestoneProvider.dispute(id);
    if (milestone.escrowHoldId) {
      await this.walletService.disputeEscrow(
        milestone.escrowHoldId,
        `Milestone ${id} disputed`,
      );
    }
    await this.contractProvider.setStatus(
      milestone.contractId,
      ContractStatus.DISPUTED,
    );
    return milestone;
  }

  async markContractDisputed(
    contractId: string,
    milestoneId?: string,
    manager?: EntityManager,
  ): Promise<void> {
    if (milestoneId) {
      await this.milestoneProvider.dispute(milestoneId, manager);
    }
    await this.contractProvider.setStatus(
      contractId,
      ContractStatus.DISPUTED,
      manager,
    );
  }

  assertContractParty(contractId: string, userId: string) {
    return this.contractProvider.assertPartyToContract(contractId, userId);
  }

  assertMilestoneBelongsToContract(milestoneId: string, contractId: string) {
    return this.milestoneProvider.assertBelongsToContract(
      milestoneId,
      contractId,
    );
  }

  resolveMilestoneDispute(milestoneId: string, status: MilestoneStatus) {
    return this.milestoneProvider.resolveDispute(milestoneId, status);
  }

  private async assertMilestoneParty(
    id: string,
    callerUserId: string,
    allowed: (contract: Contract) => boolean,
    errorMessage: string,
  ): Promise<void> {
    const milestone = await this.milestoneProvider.findById(id);
    const contract = await this.contractProvider.findById(milestone.contractId);

    if (!allowed(contract)) {
      throw new ForbiddenException(errorMessage);
    }
  }

  private async assertProposalEmployer(
    proposalId: string,
    callerUserId: string,
  ): Promise<void> {
    const proposal = await this.proposalProvider.findById(proposalId);
    await this.opportunityProvider.findOwnedById(
      proposal.opportunityId,
      callerUserId,
    );
  }
}
