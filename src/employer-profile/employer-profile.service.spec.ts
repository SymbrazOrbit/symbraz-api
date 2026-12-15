import { Test, TestingModule } from '@nestjs/testing';
import { EmployerProfileService } from './employer-profile.service';
import { EmployerProfileCoreProvider } from './providers/employer-profile-core.provider';
import { UserService } from '../user/user.service';
import { AuthService } from '../auth/auth.service';
import { OrganizationService } from '../organization/organization.service';
import { EmployerProfile } from './entities/employer-profile.entity';
import { Organization } from '../organization/entities/organization.entity';
import { AccountType } from '../common/enums/account-type.enum';
import { OrganizationSize } from '../organization/enums/organization-size.enum';
import { OrganizationVerificationStatus } from '../organization/enums/organization-verification-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CreateOrganizationDto } from '../organization/dtos/create-organization.dto';

describe('EmployerProfileService', () => {
  const userId = 'user-1';
  const organizationId = 'org-1';

  let service: EmployerProfileService;
  let coreProvider: {
    getOrCreateForUser: jest.Mock;
    findByUserId: jest.Mock;
    update: jest.Mock;
  };
  let userService: { addRole: jest.Mock };
  let authService: { issueTokensForUser: jest.Mock };
  let organizationService: { createOrganization: jest.Mock };

  const organization = {
    id: organizationId,
    name: 'Symbraz Labs',
    slug: 'symbraz-labs',
    industry: 'Software',
    size: OrganizationSize.SMALL,
    website: 'https://symbraz.example.com',
    hqCity: 'Abuja',
    hqCountry: 'Nigeria',
    description: 'Engineering and R&D arm',
    verificationStatus: OrganizationVerificationStatus.VERIFIED,
  } as Organization;

  const makeProfile = (
    overrides: Partial<EmployerProfile> = {},
  ): EmployerProfile =>
    ({
      id: 'profile-1',
      userId,
      accountType: AccountType.ORGANIZATION,
      organizationId,
      organization,
      hiringInterests: ['AI Engineers'],
      eventHistory: [],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      ...overrides,
    }) as EmployerProfile;

  beforeEach(async () => {
    jest.clearAllMocks();
    coreProvider = {
      getOrCreateForUser: jest.fn(),
      findByUserId: jest.fn(),
      update: jest.fn(),
    };
    userService = { addRole: jest.fn().mockResolvedValue(undefined) };
    authService = {
      issueTokensForUser: jest.fn().mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      }),
    };
    organizationService = {
      createOrganization: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployerProfileService,
        {
          provide: EmployerProfileCoreProvider,
          useValue: coreProvider,
        },
        { provide: UserService, useValue: userService },
        { provide: AuthService, useValue: authService },
        { provide: OrganizationService, useValue: organizationService },
      ],
    }).compile();

    service = module.get(EmployerProfileService);
  });

  it('returns the employer profile with organization summary and verificationStatus', async () => {
    coreProvider.findByUserId.mockResolvedValue(makeProfile());

    await expect(service.getByUserId(userId)).resolves.toEqual({
      id: 'profile-1',
      userId,
      accountType: AccountType.ORGANIZATION,
      organizationId,
      organization: {
        id: organizationId,
        name: 'Symbraz Labs',
        slug: 'symbraz-labs',
        industry: 'Software',
        size: OrganizationSize.SMALL,
        website: 'https://symbraz.example.com',
        hqCity: 'Abuja',
        hqCountry: 'Nigeria',
        description: 'Engineering and R&D arm',
        verificationStatus: OrganizationVerificationStatus.VERIFIED,
      },
      hiringInterests: ['AI Engineers'],
      eventHistory: [],
      verificationStatus: OrganizationVerificationStatus.VERIFIED,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    });
  });

  it('returns null organization details for an individual employer', async () => {
    coreProvider.findByUserId.mockResolvedValue(
      makeProfile({
        accountType: AccountType.INDIVIDUAL,
        organizationId: null as unknown as string,
        organization: null as unknown as Organization,
      }),
    );

    const result = await service.getByUserId(userId);

    expect(result.organization).toBeNull();
    expect(result.organizationId).toBeNull();
    expect(result.verificationStatus).toBeNull();
  });

  it('creates and links an organization in one call', async () => {
    const dto: CreateOrganizationDto = {
      name: 'New Company',
      industry: 'Software',
      size: OrganizationSize.SMALL,
    };
    const newOrganization: Organization = {
      ...organization,
      id: 'org-2',
      name: 'New Company',
    };
    organizationService.createOrganization.mockResolvedValue(newOrganization);
    coreProvider.update.mockResolvedValue(undefined);
    coreProvider.findByUserId.mockResolvedValue(
      makeProfile({
        organizationId: newOrganization.id,
        organization: newOrganization,
      }),
    );

    const result = await service.createAndLinkOrganization(userId, dto);

    expect(organizationService.createOrganization).toHaveBeenCalledWith(
      dto,
      userId,
    );
    expect(coreProvider.update).toHaveBeenCalledWith(userId, {
      accountType: AccountType.ORGANIZATION,
      organizationId: newOrganization.id,
    });
    expect(coreProvider.findByUserId).toHaveBeenCalledWith(userId);
    expect(result).toMatchObject({
      accountType: AccountType.ORGANIZATION,
      organizationId: newOrganization.id,
      organization: {
        id: newOrganization.id,
        name: 'New Company',
        verificationStatus: OrganizationVerificationStatus.VERIFIED,
      },
      verificationStatus: OrganizationVerificationStatus.VERIFIED,
    });
  });

  it('returns the refreshed profile after an update', async () => {
    const dto = { hiringInterests: ['Public Speakers'] };
    coreProvider.update.mockResolvedValue(undefined);
    coreProvider.findByUserId.mockResolvedValue(
      makeProfile({ hiringInterests: ['Public Speakers'] }),
    );

    const result = await service.updateMyProfile(userId, dto);

    expect(coreProvider.update).toHaveBeenCalledWith(userId, dto);
    expect(coreProvider.findByUserId).toHaveBeenCalledWith(userId);
    expect(result.hiringInterests).toEqual(['Public Speakers']);
    expect(result.organization?.verificationStatus).toBe(
      OrganizationVerificationStatus.VERIFIED,
    );
  });

  it('returns a standardized profile and fresh tokens when creating or fetching the profile', async () => {
    coreProvider.getOrCreateForUser.mockResolvedValue(makeProfile());

    const result = await service.createOrGetMyProfile(userId);

    expect(userService.addRole).toHaveBeenCalledWith(userId, UserRole.EMPLOYER);
    expect(authService.issueTokensForUser).toHaveBeenCalledWith(userId);
    expect(result.accessToken).toBe('access-token');
    expect(result.refreshToken).toBe('refresh-token');
    expect(result.profile.organization?.name).toBe('Symbraz Labs');
    expect(result.profile.verificationStatus).toBe(
      OrganizationVerificationStatus.VERIFIED,
    );
  });
});
