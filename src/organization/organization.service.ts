import { Injectable } from '@nestjs/common';
import { OrganizationCoreProvider } from './providers/organization-core.provider';
import { OrganizationMemberProvider } from './providers/organization-member.provider';
import { OrganizationVerificationProvider } from './providers/organization-verification.provider';
import { CreateOrganizationDto } from './dtos/create-organization.dto';
import { UpdateOrganizationDto } from './dtos/update-organization.dto';
import { InviteMemberDto } from './dtos/invite-member.dto';
import { UpdateMemberRoleDto } from './dtos/update-member-role.dto';
import { SubmitVerificationDocumentDto } from './dtos/submit-verification-document.dto';
import { ReviewVerificationDto } from './dtos/review-verification.dto';
import { Organization } from './entities/organization.entity';
import { OrganizationMember } from './entities/organization-member.entity';
import { OrganizationVerification } from './entities/organization-verification.entity';
import { OrganizationVerificationStatus } from './enums/organization-verification-status.enum';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly coreProvider: OrganizationCoreProvider,
    private readonly memberProvider: OrganizationMemberProvider,
    private readonly verificationProvider: OrganizationVerificationProvider,
  ) {}

  async createOrganization(
    dto: CreateOrganizationDto,
    ownerId: string,
  ): Promise<Organization> {
    const organization = await this.coreProvider.create(dto, ownerId);

    await this.memberProvider.createOwnerMembership(organization.id, ownerId);

    return organization;
  }

  async getById(id: string): Promise<Organization> {
    return this.coreProvider.findById(id);
  }

  async getBySlug(slug: string): Promise<Organization> {
    return this.coreProvider.findBySlug(slug);
  }

  async updateOrganization(
    id: string,
    dto: UpdateOrganizationDto,
  ): Promise<Organization> {
    return this.coreProvider.update(id, dto);
  }

  async inviteMember(
    organizationId: string,
    dto: InviteMemberDto,
    invitedBy: string,
  ): Promise<OrganizationMember> {
    return this.memberProvider.invite(organizationId, dto, invitedBy);
  }

  async acceptInvite(
    memberId: string,
    userId: string,
  ): Promise<OrganizationMember> {
    return this.memberProvider.acceptInvite(memberId, userId);
  }

  async updateMemberRole(
    memberId: string,
    dto: UpdateMemberRoleDto,
  ): Promise<OrganizationMember> {
    return this.memberProvider.updateRole(memberId, dto);
  }

  async removeMember(memberId: string): Promise<OrganizationMember> {
    return this.memberProvider.remove(memberId);
  }

  async listMembers(organizationId: string): Promise<OrganizationMember[]> {
    return this.memberProvider.listByOrganization(organizationId);
  }

  async findMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMember | null> {
    return this.memberProvider.findMembership(organizationId, userId);
  }

  async submitVerificationDocument(
    organizationId: string,
    dto: SubmitVerificationDocumentDto,
  ): Promise<OrganizationVerification> {
    return this.verificationProvider.submit(organizationId, dto);
  }

  async reviewVerificationDocument(
    verificationId: string,
    reviewerId: string,
    dto: ReviewVerificationDto,
  ): Promise<OrganizationVerification> {
    const verification = await this.verificationProvider.review(
      verificationId,
      reviewerId,
      dto,
    );

    if (dto.status === OrganizationVerificationStatus.VERIFIED) {
      const allVerified =
        await this.verificationProvider.areAllRequiredDocumentsVerified(
          verification.organizationId,
        );

      if (allVerified) {
        await this.coreProvider.markVerificationStatus(
          verification.organizationId,
          OrganizationVerificationStatus.VERIFIED,
        );
      }
    }

    if (dto.status === OrganizationVerificationStatus.REJECTED) {
      await this.coreProvider.markVerificationStatus(
        verification.organizationId,
        OrganizationVerificationStatus.REJECTED,
      );
    }

    return verification;
  }

  async listVerificationDocuments(
    organizationId: string,
  ): Promise<OrganizationVerification[]> {
    return this.verificationProvider.listByOrganization(organizationId);
  }
}
