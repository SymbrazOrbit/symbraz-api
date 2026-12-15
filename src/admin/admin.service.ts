import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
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
import { DisputeStatus } from './enums/dispute-status.enum';
import { Dispute } from './entities/dispute.entity';
import { Booking } from '../learning-marketplace/entities/booking.entity';
import { BookingStatus } from '../learning-marketplace/enums/booking-status.enum';
import { MilestoneStatus } from '../talent-marketplace/enums/milestone-status.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';
import { EscrowStatus } from '../wallet/enums/escrow-status.enum';
import { TalentMarketplaceService } from 'src/talent-marketplace/talent-marketplace.service';
import { TutorProfileService } from 'src/tutor-profile/tutor-profile.service';
import { AdminUserResponseDto } from '../user/dtos/admin-user-response.dto';

const MILESTONE_RELATED_ENTITY_TYPE = 'milestone';
const DEFAULT_COMPLETED_DISPUTE_WINDOW_DAYS = 7;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const DISPUTABLE_BOOKING_STATUSES = [
  BookingStatus.CONFIRMED,
  BookingStatus.IN_PROGRESS,
  BookingStatus.COMPLETED,
];

interface DisputeTarget {
  booking?: Booking;
  contractId?: string;
  milestoneId?: string;
  escrowHoldId?: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly assignmentProvider: AdminAssignmentProvider,
    private readonly auditLogProvider: AuditLogProvider,
    private readonly disputeProvider: DisputeProvider,
    private readonly userService: UserService,
    private readonly walletService: WalletService,
    private readonly bookingLifecycleProvider: BookingLifecycleProvider,
    private readonly talentMarketplaceService: TalentMarketplaceService,
    private readonly tutorProfileService: TutorProfileService,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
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

  async suspendUser(
    userId: string,
    reason: string,
    actorId: string,
  ): Promise<AdminUserResponseDto> {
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
    return AdminUserResponseDto.fromEntity(user);
  }

  async reactivateUser(
    userId: string,
    actorId: string,
  ): Promise<AdminUserResponseDto> {
    const user = await this.userService.updateStatus(userId, UserStatus.ACTIVE);
    await this.auditLogProvider.record({
      actorUserId: actorId,
      action: 'user_reactivated',
      targetType: 'user',
      targetId: userId,
    });
    return AdminUserResponseDto.fromEntity(user);
  }

  async getUser(userId: string): Promise<AdminUserResponseDto> {
    const user = await this.userService.getById(userId);
    return AdminUserResponseDto.fromEntity(user);
  }

  getAuditTrail(targetType: string, targetId: string) {
    return this.auditLogProvider.listForTarget(targetType, targetId);
  }

  async createDispute(
    raisedByUserId: string,
    dto: CreateDisputeDto,
  ): Promise<Dispute> {
    const target = await this.assertCallerIsPartyToRelatedEntity(
      raisedByUserId,
      dto,
    );

    await this.assertNoOpenDispute(dto);

    if (dto.escrowHoldId) {
      const hold = await this.walletService.getEscrowHold(dto.escrowHoldId);
      if (
        hold.status === EscrowStatus.RELEASED ||
        hold.status === EscrowStatus.REFUNDED
      ) {
        throw new BadRequestException(
          'Dispute cannot be created on a released or refunded hold',
        );
      }
    }

    if (target.booking) {
      this.assertBookingDisputable(target.booking);
    }

    const disputeData: Partial<Dispute> = { raisedByUserId, ...dto };
    if (target.escrowHoldId) {
      disputeData.escrowHoldId = target.escrowHoldId;
    }

    return this.dataSource.transaction(async (manager: EntityManager) => {
      const dispute = await this.disputeProvider.create(disputeData, manager);

      if (target.escrowHoldId) {
        await this.walletService.disputeEscrow(
          target.escrowHoldId,
          dto.evidence,
          manager,
        );
      }

      if (target.booking) {
        await this.bookingLifecycleProvider.dispute(
          target.booking.id,
          raisedByUserId,
          manager,
        );
      } else if (target.contractId) {
        await this.talentMarketplaceService.markContractDisputed(
          target.contractId,
          target.milestoneId,
          manager,
        );
      }

      return dispute;
    });
  }

  private async assertNoOpenDispute(dto: CreateDisputeDto): Promise<void> {
    const hasOpenDispute = await this.disputeProvider.hasOpenDisputeForEntity(
      dto.relatedEntityId,
      dto.relatedEntityType,
    );

    if (hasOpenDispute) {
      throw new ConflictException(
        `A dispute is already open for this ${dto.relatedEntityType}`,
      );
    }
  }

  private assertBookingDisputable(booking: Booking): void {
    if (!DISPUTABLE_BOOKING_STATUSES.includes(booking.status)) {
      throw new BadRequestException(
        'Only confirmed, in-progress or recently completed bookings can be disputed',
      );
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      return;
    }

    const completedAt = booking.completedAt
      ? new Date(booking.completedAt)
      : null;
    if (!completedAt || Number.isNaN(completedAt.getTime())) {
      throw new BadRequestException(
        'Completed booking is missing its completion timestamp',
      );
    }

    const windowDays = this.getCompletedDisputeWindowDays();
    const earliestAllowed = Date.now() - windowDays * MILLISECONDS_PER_DAY;
    if (completedAt.getTime() < earliestAllowed) {
      throw new BadRequestException(
        `Completed bookings can only be disputed within ${windowDays} days of completion`,
      );
    }
  }

  private getCompletedDisputeWindowDays(): number {
    const configured = this.configService.get<number>(
      'dispute.completedWindowDays',
    );
    if (
      typeof configured === 'number' &&
      Number.isFinite(configured) &&
      configured >= 0
    ) {
      return configured;
    }
    return DEFAULT_COMPLETED_DISPUTE_WINDOW_DAYS;
  }

  private async assertCallerIsPartyToRelatedEntity(
    userId: string,
    dto: CreateDisputeDto,
  ): Promise<DisputeTarget> {
    switch (dto.relatedEntityType) {
      case DisputeRelatedEntityType.BOOKING:
        return this.assertBookingParty(
          userId,
          dto.relatedEntityId,
          dto.escrowHoldId,
        );
      case DisputeRelatedEntityType.CONTRACT:
        return this.assertContractParty(
          userId,
          dto.relatedEntityId,
          dto.escrowHoldId,
        );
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
  ): Promise<DisputeTarget> {
    const booking = await this.bookingLifecycleProvider.assertPartyToBooking(
      bookingId,
      userId,
    );

    if (escrowHoldId && booking.escrowHoldId !== escrowHoldId) {
      throw new BadRequestException(
        'Escrow hold does not belong to the referenced booking',
      );
    }

    return {
      booking,
      escrowHoldId: escrowHoldId ?? booking.escrowHoldId ?? undefined,
    };
  }

  private async assertContractParty(
    userId: string,
    contractId: string,
    escrowHoldId?: string,
  ): Promise<DisputeTarget> {
    await this.talentMarketplaceService.assertContractParty(contractId, userId);

    let milestoneId: string | undefined;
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
      milestoneId = hold.relatedEntityId;
    }

    return { contractId, milestoneId, escrowHoldId };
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
        if (
          (dispute.relatedEntityType as DisputeRelatedEntityType) ===
          DisputeRelatedEntityType.BOOKING
        ) {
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

  listMyDisputes(userId: string) {
    return this.disputeProvider.listByRaisedByUserId(userId);
  }
}
