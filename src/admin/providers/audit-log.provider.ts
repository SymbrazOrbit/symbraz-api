import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';

@Injectable()
export class AuditLogProvider {
  constructor(
    @InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>,
  ) {}

  async record(params: {
    actorUserId: string;
    action: string;
    targetType: string;
    targetId: string;
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  }): Promise<void> {
    await this.repo.save(
      this.repo.create({
        actorUserId: params.actorUserId,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        before: params.before ?? null,
        after: params.after ?? null,
      }),
    );
  }

  async listForTarget(
    targetType: string,
    targetId: string,
  ): Promise<AuditLog[]> {
    return this.repo.find({
      where: { targetType, targetId },
      order: { createdAt: 'ASC' },
    });
  }
}
