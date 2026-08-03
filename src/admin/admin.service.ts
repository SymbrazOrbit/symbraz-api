import { Injectable } from '@nestjs/common';
import { AdminAssignmentProvider } from './providers/admin-assignment.provider';
import { AuditLogProvider } from './providers/audit-log.provider';
import { DisputeProvider } from './providers/dispute.provider';
import { UserService } from '../user/user.service';
import { WalletService } from '../wallet/wallet.service';
import { AdminRole } from './enums/admin-role.enum';
import { UserStatus } from '../common/enums/user-status.enum';
import { CreateDisputeDto } from './dtos/create-dispute.dto';
import { DisputeResolution } from './enums/dispute-resolution.enum';
import { EscrowReleaseTrigger } from '../wallet/enums/escrow-release-trigger.enum';

@Injectable()
export class AdminService {
  constructor(
    private readonly assignmentProvider: AdminAssignmentProvider,
    private readonly auditLogProvider: AuditLogProvider,
    private readonly disputeProvider: DisputeProvider,
    private readonly userService: UserService,
    private readonly walletService: WalletService,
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

  createDispute(raisedByUserId: string, dto: CreateDisputeDto) {
    return this.disputeProvider.create({ raisedByUserId, ...dto });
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
    const dispute = await this.disputeProvider.resolve(
      disputeId,
      resolution,
      notes,
    );

    if (dispute.escrowHoldId) {
      if (resolution === DisputeResolution.RELEASE_TO_PAYEE) {
        await this.walletService.releaseEscrow(
          dispute.escrowHoldId,
          EscrowReleaseTrigger.ADMIN_RESOLUTION,
        );
      } else {
        await this.walletService.refundEscrow(dispute.escrowHoldId, notes);
      }
    }

    await this.auditLogProvider.record({
      actorUserId: actorId,
      action: 'dispute_resolved',
      targetType: 'dispute',
      targetId: disputeId,
      after: { resolution, notes },
    });

    // NOTE: does not update the underlying Booking/Milestone status, that
    // reconciliation crosses modules and is a follow-up, not done here.
    return dispute;
  }

  listOpenDisputes() {
    return this.disputeProvider.listOpen();
  }
}
