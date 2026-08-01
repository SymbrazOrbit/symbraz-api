import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrganizationMember } from '../entities/organization-member.entity';
import { OrganizationMemberRole } from '../enums/organization-member-role.enum';
import { OrganizationMemberStatus } from '../enums/organization-member-status.enum';
import { InviteMemberDto } from '../dtos/invite-member.dto';
import { UpdateMemberRoleDto } from '../dtos/update-member-role.dto';

@Injectable()
export class OrganizationMemberProvider {
  constructor(
    @InjectRepository(OrganizationMember)
    private readonly memberRepository: Repository<OrganizationMember>,
  ) {}

  async createOwnerMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMember> {
    const member = this.memberRepository.create({
      organizationId,
      userId,
      role: OrganizationMemberRole.OWNER,
      status: OrganizationMemberStatus.ACTIVE,
      joinedAt: new Date(),
    });

    return this.memberRepository.save(member);
  }

  async invite(
    organizationId: string,
    dto: InviteMemberDto,
    invitedBy: string,
  ): Promise<OrganizationMember> {
    const existing = await this.memberRepository.findOne({
      where: { organizationId, userId: dto.userId },
    });

    if (existing) {
      throw new ConflictException(
        'User is already a member or has a pending invite',
      );
    }

    const member = this.memberRepository.create({
      organizationId,
      userId: dto.userId,
      role: dto.role,
      permissions: dto.permissions ?? [],
      status: OrganizationMemberStatus.INVITED,
      invitedBy,
    });

    return this.memberRepository.save(member);
  }

  async acceptInvite(
    memberId: string,
    userId: string,
  ): Promise<OrganizationMember> {
    const member = await this.findById(memberId);

    if (member.userId !== userId) {
      throw new ConflictException(
        'This invite does not belong to the current user',
      );
    }

    member.status = OrganizationMemberStatus.ACTIVE;
    member.joinedAt = new Date();

    return this.memberRepository.save(member);
  }

  async updateRole(
    memberId: string,
    dto: UpdateMemberRoleDto,
  ): Promise<OrganizationMember> {
    const member = await this.findById(memberId);

    if (dto.role) {
      member.role = dto.role;
    }

    if (dto.permissions) {
      member.permissions = dto.permissions;
    }

    return this.memberRepository.save(member);
  }

  async remove(memberId: string): Promise<OrganizationMember> {
    const member = await this.findById(memberId);

    member.status = OrganizationMemberStatus.REMOVED;

    return this.memberRepository.save(member);
  }

  async listByOrganization(
    organizationId: string,
  ): Promise<OrganizationMember[]> {
    return this.memberRepository.find({ where: { organizationId } });
  }

  async findMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMember | null> {
    return this.memberRepository.findOne({ where: { organizationId, userId } });
  }

  async findById(memberId: string): Promise<OrganizationMember> {
    const member = await this.memberRepository.findOne({
      where: { id: memberId },
    });

    if (!member) {
      throw new NotFoundException('Organization member not found');
    }

    return member;
  }
}
