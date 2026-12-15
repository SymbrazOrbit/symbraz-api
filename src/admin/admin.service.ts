import { DataSource, InjectDataSource } from '@nestjs/typeorm';
import { BadRequestException, Injectable } from '@nestjs/common';
import { AdminAssignmentProvider } from './providers/admin-assignment.provider';
import { AuditLogProvider } from './providers/audit-log.provider';
import { DisputeProvider } from './providers/dispute.provider';
import { UserService } from '../user/user.service';
import { WalletService } from '../wallet/wallet.service';
import { BookingLifecycleProvider } from '../learning-marketplace/providers/booking-lifecycle.provider';
import { AdminRole } from './enums/admin-role.enum';
import { UserStatus } from '../common/enums/user-status.enum';
import { CreateDisputeDto } from './dtos/create-dispute.dto';
import { DisputeRelatedEntityType } from './enums/dispute-related-entity-type.enum';
import { DisputeResolution } from './enums/dispute-resolution.enum';
import { Dispute } from './entities/dispute.entity';
import { BookingStatus } from '../learning-marketplace/enums/booking-status.enum';
import { MilestoneStatus } from '../talent-marketplace/enums/milestone-status.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';
import { TalentMarketplaceService } from 'src/talent-marketplace/talent-marketplace.service';
import { TutorProfileService } from 'src/tutor-profile/tutor-profile.service';

const MILESTONE_RELATED_ENTITY_TYPE = 'milestone';

@Injectable()
export class AdminService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly assignmentProvider: AdminAssignmentProvider,
    private readonly auditLogProvider: AuditLogProvider,
    private readonly disputeProvider: DisputeProvider,
    private readonly userService: UserService,
    private readonly walletService: WalletService,
    private readonly bookingLifecycleProvider: BookingLifecycleProvider,
    private readonly talentMarketplaceService: TalentMarketplaceService,
    private readonly tutorProfileService: TutorProfileService,
  ) {}

  async assignAdminRole(userId: string, role: AdminRole, assignedBy: string) {
    const result = await this.assignmentProvider.assign(
      userId,
      role,
      assignedBy,
    );
    await this.auditLogProvider.record({
      actorUserId: assignedBy,
      action: 'admin_role_assigned',
      targetType: 'user',
      targetId: userId,
      after: { role },
    });
    return result;
  }

  async revokeAdminRole(userId: string, role: AdminRole, actorId: string) {
    await this.assignmentProvider.revoke(userId, role);
    await this.auditLogProvider.record({
      actorUserId: actorId,
      action: 'admin_role_revoked',
      targetType: 'user',
      targetId: userId,
      before: { role },
    });
  }

  async suspendUser(userId: string, reason: string, actorId: string) {
    const user = await this.userService.updateStatus(
      userId,
      UserStatus.SUSPENDED,
    );
    await this.auditLogProvider.record({
      actorUserId: actorId,
      action: 'user_suspended',
      targetType: 'user',
      targetId: userId,
      after: { reason },
    });
    return user;
  }

  async reactivateUser(userId: string, actorId: string) {
    const user = await this.userService.updateStatus(userId, UserStatus.ACTIVE);
    await this.auditLogProvider.record({
      actorUserId: actorId,
      action: 'user_reactivated',
      targetType: 'user',
      targetId: userId,
    });
    return user;
  }

  getUser(userId: string) {
    return this.userService.getById(userId);
  }

  getAuditTrail(targetType: string, targetId: string) {
    return this.auditLogProvider.listForTarget(targetType, targetId);
  }

  private async checkDuplicateDispute(dto: CreateDisputeDto): Promise<void> {
    if (dto.escrowHoldId) {
      const open = await this.disputeProvider.hasOpenDisputeForEntity(
        dto.escrowHoldId,
        dto.relatedEntityType,
      );
      if (open) {
        throw new BadRequestException('A dispute is already open for this escrow hold');
      }
    }
  }

  async createDispute(raisedByUserId: string, dto: CreateDisputeDto) {
    await this.assertCallerIsPartyToRelatedEntity(raisedByUserId, dto);
    await this.checkDuplicateDispute(dto);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const dispute = await this.disputeProvider.create({
        raisedByUserId,
        ...dto,
        status: DisputeStatus.OPEN,
      });

      if (dto.escrowHoldId) {
        await this.walletService.disputeEscrow(dto.escrowHoldId, dto.evidence || '');
      }

      if (dto.relatedEntityType === DisputeRelatedEntityType.BOOKING && dto.relatedEntityId) {
        await this.dataSource.manager.update(
          Booking,
          { id: dto.relatedEntityId },
          { status: BookingStatus.DISPUTED },
        );
      } else if (dto.relatedEntityType === DisputeRelatedEntityType.CONTRACT && dto.relatedEntityId) {
        const milestone = await this.milestoneProvider.findById(dto.relatedEntityId);
        if (milestone) {
          await this.dataSource.manager.update(
            Milestone,
            { id: milestone.id },
            { status: MilestoneStatus.DISPUTED },
          );
        }
      }

      await queryRunner.commitTransaction();
      return dispute;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    }
  }

  private async assertCallerIsPartyToRelatedEntity(
    userId: string,
    dto: CreateDisputeDto,
  ): Promise<void> {
    switch (dto.relatedEntityType) {
      case DisputeRelatedEntityType.BOOKING:
        await this.assertBookingParty(
          userId,
          dto.relatedEntityId,
          dto.escrowHoldId,
        );
        return;
      case DisputeRelatedEntityType.CONTRACT:
        await this.assertContractParty(
          userId,
          dto.relatedEntityId,
          dto.escrowHoldId,
        );
        return;
      default:
        throw new BadRequestException(
          'Unsupported dispute related entity type',
        );
    }
  }

  private async assertBookingParty(
    userId: string,
    bookingId: string,
    escrowHoldId?: string,
  ): Promise<void> {
    const booking = await this.bookingLifecycleProvider.assertPartyToBooking(
      bookingId,
      userId,
    );

    if (escrowHoldId && booking.escrowHoldId !== escrowHoldId) {
      throw new BadRequestException(
        'Escrow hold does not belong to the referenced booking',
      );
    }
  }

  private async assertContractParty(
    userId: string,
    contractId: string,
    escrowHoldId?: string,
  ): Promise<void> {
    await this.talentMarketplaceService.assertContractParty(contractId, userId);

    if (escrowHoldId) {
      const hold = await this.walletService.getEscrowHold(escrowHoldId);

      if (hold.relatedEntityType !== MILESTONE_RELATED_ENTITY_TYPE) {
        throw new BadRequestException(
          'Escrow hold is not linked to a milestone of the referenced contract',
        );
      }

      await this.talentMarketplaceService.assertMilestoneBelongsToContract(
        hold.relatedEntityId,
        contractId,
      );
    }
  }

  async assignDispute(disputeId: string, adminId: string) {
    return this.disputeProvider.assign(disputeId, adminId);
  }

  async resolveDispute(
    disputeId: string,
    resolution: DisputeResolution,
    notes: string,
    actorId: string,
  ) {
    const dispute = await this.disputeProvider.findById(disputeId);

    if (dispute.status === DisputeStatus.RESOLVED) {
      throw new BadRequestException('Dispute already resolved');
    }

    // 1. Wallet movement first – if this fails the dispute stays OPEN/UNDER_REVIEW
    if (dispute.escrowHoldId) {
      if (resolution === DisputeResolution.RELEASE_TO_PAYEE) {
        if (dispute.relatedEntityType === DisputeRelatedEntityType.BOOKING) {
          await this.releaseBookingEscrowForDispute(dispute.escrowHoldId);
        } else {
          await this.walletService.releaseEscrow(
            dispute.escrowHoldId,
            EscrowReleaseTrigger.ADMIN_RESOLUTION,
          );
        }
      } else {
        await this.walletService.refundEscrow(dispute.escrowHoldId, notes);
      }
    }

    // 2. Reconcile related entity status (booking/milestone) after money movement
    await this.reconcileRelatedEntityStatus(dispute, resolution, notes);

    // 3. Mark the dispute RESOLVED
    const resolvedDispute = await this.disputeProvider.resolve(
      disputeId,
      resolution,
      notes,
    );

    // 4. Record the resolution in the audit trail
    await this.auditLogProvider.record({
      actorUserId: actorId,
      action: 'dispute_resolved',
      targetType: 'dispute',
      targetId: disputeId,
      after: { resolution, notes },
    });

    return resolvedDispute;
  }

  private async reconcileRelatedEntityStatus(
    dispute: Dispute,
    resolution: DisputeResolution,
    notes: string,
  ): Promise<void> {
    switch (dispute.relatedEntityType as DisputeRelatedEntityType) {
      case DisputeRelatedEntityType.BOOKING:
        await this.reconcileBookingStatus(
          dispute.relatedEntityId,
          resolution,
          notes,
        );
        return;
      case DisputeRelatedEntityType.CONTRACT:
        await this.reconcileMilestoneStatus(dispute, resolution);
        return;
      default:
        throw new BadRequestException(
          'Unsupported dispute related entity type',
        );
    }
  }

  private async releaseBookingEscrowForDispute(
    escrowHoldId: string,
  ): Promise<void> {
    const hold = await this.walletService.getEscrowHold(escrowHoldId);
    const payeeUserId = await this.walletService.getWalletOwnerId(
      hold.payeeWalletId,
    );

    await this.tutorProfileService.assertKycVerified(
      payeeUserId,
      'Tutor KYC verification is required before receiving payment',
    );

    await this.walletService.releaseEscrow(
      escrowHoldId,
      EscrowReleaseTrigger.ADMIN_RESOLUTION,
    );
  }

  private async reconcileBookingStatus(
    bookingId: string,
    resolution: DisputeResolution,
    notes: string,
  ): Promise<void> {
    const targetStatus =
      resolution === DisputeResolution.RELEASE_TO_PAYEE
        ? BookingStatus.COMPLETED
        : BookingStatus.CANCELLED;
    await this.bookingLifecycleProvider.resolveDispute(
      bookingId,
      targetStatus,
      notes,
    );
  }

  private async reconcileMilestoneStatus(
    dispute: Dispute,
    resolution: DisputeResolution,
  ): Promise<void> {
    if (!dispute.escrowHoldId) {
      return;
    }

    const hold = await this.walletService.getEscrowHold(dispute.escrowHoldId);

    if (hold.relatedEntityType !== MILESTONE_RELATED_ENTITY_TYPE) {
      throw new BadRequestException('Escrow hold is not linked to a milestone');
    }

    const targetStatus =
      resolution === DisputeResolution.RELEASE_TO_PAYEE
        ? MilestoneStatus.PAID
        : MilestoneStatus.CANCELLED;
    await this.talentMarketplaceService.resolveMilestoneDispute(
      hold.relatedEntityId,
      targetStatus,
    );
  }

  listOpenDisputes() {
    return this.disputeProvider.listOpen();
  }
}
