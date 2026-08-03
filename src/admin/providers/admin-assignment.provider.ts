import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminAssignment } from '../entities/admin-assignment.entity';
import { AdminRole } from '../enums/admin-role.enum';

@Injectable()
export class AdminAssignmentProvider {
  constructor(
    @InjectRepository(AdminAssignment)
    private readonly repo: Repository<AdminAssignment>,
  ) {}

  async assign(
    userId: string,
    role: AdminRole,
    assignedBy: string,
  ): Promise<AdminAssignment> {
    const existing = await this.repo.findOne({ where: { userId, role } });
    if (existing && !existing.revokedAt)
      throw new ConflictException('User already holds this admin role');
    if (existing) {
      existing.revokedAt = null;
      existing.assignedBy = assignedBy;
      return this.repo.save(existing);
    }
    return this.repo.save(this.repo.create({ userId, role, assignedBy }));
  }

  async revoke(userId: string, role: AdminRole): Promise<void> {
    await this.repo.update({ userId, role }, { revokedAt: new Date() });
  }

  async getActiveRoles(userId: string): Promise<AdminRole[]> {
    const rows = await this.repo
      .createQueryBuilder('a')
      .where('a.user_id = :userId', { userId })
      .andWhere('a.revoked_at IS NULL')
      .getMany();
    return rows.map((r) => r.role);
  }
}
