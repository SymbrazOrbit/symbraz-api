import { ApiProperty } from '@nestjs/swagger';
import { EmployerProfile } from '../entities/employer-profile.entity';
import { AccountType } from '../../common/enums/account-type.enum';
import { Organization } from '../../organization/entities/organization.entity';
import { OrganizationSize } from '../../organization/enums/organization-size.enum';
import { OrganizationVerificationStatus } from '../../organization/enums/organization-verification-status.enum';

export class EmployerOrganizationSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ nullable: true, type: String })
  industry: string | null;

  @ApiProperty({
    enum: OrganizationSize,
    nullable: true,
  })
  size: OrganizationSize | null;

  @ApiProperty({ nullable: true, type: String })
  website: string | null;

  @ApiProperty({ nullable: true, type: String })
  hqCity: string | null;

  @ApiProperty({ nullable: true, type: String })
  hqCountry: string | null;

  @ApiProperty({ nullable: true, type: String })
  description: string | null;

  @ApiProperty({ enum: OrganizationVerificationStatus })
  verificationStatus: OrganizationVerificationStatus;
}

export class EmployerProfileResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty({ enum: AccountType })
  accountType: AccountType;

  @ApiProperty({ nullable: true, type: String })
  organizationId: string | null;

  @ApiProperty({
    type: EmployerOrganizationSummaryDto,
    nullable: true,
    description:
      'Linked organization company details. Null for individual employer profiles.',
  })
  organization: EmployerOrganizationSummaryDto | null;

  @ApiProperty({ type: [String] })
  hiringInterests: string[];

  @ApiProperty({ type: [String] })
  eventHistory: string[];

  @ApiProperty({
    enum: OrganizationVerificationStatus,
    nullable: true,
    description:
      'Convenience mirror of organization.verificationStatus. Null for individual employer profiles.',
  })
  verificationStatus: OrganizationVerificationStatus | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

function toOrganizationSummary(
  organization: Organization,
): EmployerOrganizationSummaryDto {
  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    industry: organization.industry ?? null,
    size: organization.size ?? null,
    website: organization.website ?? null,
    hqCity: organization.hqCity ?? null,
    hqCountry: organization.hqCountry ?? null,
    description: organization.description ?? null,
    verificationStatus: organization.verificationStatus,
  };
}

export function toEmployerProfileResponse(
  profile: EmployerProfile,
): EmployerProfileResponseDto {
  const organization = profile.organization
    ? toOrganizationSummary(profile.organization)
    : null;

  return {
    id: profile.id,
    userId: profile.userId,
    accountType: profile.accountType,
    organizationId: profile.organizationId ?? null,
    organization,
    hiringInterests: profile.hiringInterests ?? [],
    eventHistory: profile.eventHistory ?? [],
    verificationStatus: organization?.verificationStatus ?? null,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}
