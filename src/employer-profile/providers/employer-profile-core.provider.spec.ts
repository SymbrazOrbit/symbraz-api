import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { EmployerProfile } from '../entities/employer-profile.entity';
import { EmployerProfileCoreProvider } from './employer-profile-core.provider';
import { OrganizationService } from '../../organization/organization.service';
import { OrganizationMemberStatus } from '../../organization/enums/organization-member-status.enum';
import { AccountType } from '../../common/enums/account-type.enum';

describe('EmployerProfileCoreProvider', () => {
  const USER_ID = 'user-1';
  const ORG_ID = 'org-1';

  let existingProfile: EmployerProfile;
  let provider: EmployerProfileCoreProvider;
  let profileRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let orgService: { findMembership: jest.Mock };

  beforeEach(async () => {
    existingProfile = {
      id: 'profile-1',
      userId: USER_ID,
      organizationId: undefined,
    } as EmployerProfile;

    profileRepo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
    orgService = { findMembership: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployerProfileCoreProvider,
        { provide: getRepositoryToken(EmployerProfile), useValue: profileRepo },
        { provide: OrganizationService, useValue: orgService },
      ],
    }).compile();

    provider = module.get(EmployerProfileCoreProvider);

    profileRepo.findOne.mockResolvedValue(existingProfile);
    profileRepo.create.mockImplementation(
      (data: Partial<EmployerProfile>) => data as EmployerProfile,
    );
    profileRepo.save.mockImplementation((profile: EmployerProfile) =>
      Promise.resolve(profile),
    );
  });

  describe('update with organizationId', () => {
    it('throws ForbiddenException when the caller is not a member of the organization', async () => {
      orgService.findMembership.mockResolvedValue(null);

      await expect(
        provider.update(USER_ID, { organizationId: ORG_ID }),
      ).rejects.toThrow(ForbiddenException);
      expect(orgService.findMembership).toHaveBeenCalledWith(ORG_ID, USER_ID);
      expect(profileRepo.save).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException when the membership is not active', async () => {
      orgService.findMembership.mockResolvedValue({
        status: OrganizationMemberStatus.INVITED,
      });

      await expect(
        provider.update(USER_ID, { organizationId: ORG_ID }),
      ).rejects.toThrow(ForbiddenException);
      expect(profileRepo.save).not.toHaveBeenCalled();
    });

    it('saves the profile when the caller is an active member', async () => {
      orgService.findMembership.mockResolvedValue({
        status: OrganizationMemberStatus.ACTIVE,
      });

      await provider.update(USER_ID, { organizationId: ORG_ID });

      expect(orgService.findMembership).toHaveBeenCalledWith(ORG_ID, USER_ID);
      expect(profileRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: ORG_ID }),
      );
    });
  });

  describe('update without organizationId', () => {
    it('does not check membership and saves the profile', async () => {
      await provider.update(USER_ID, { hiringInterests: ['AI Engineers'] });

      expect(orgService.findMembership).not.toHaveBeenCalled();
      expect(profileRepo.save).toHaveBeenCalledTimes(1);
    });

    it('requires organizationId for an organization account type without one set', async () => {
      await expect(
        provider.update(USER_ID, { accountType: AccountType.ORGANIZATION }),
      ).rejects.toThrow(BadRequestException);
      expect(profileRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('organization relation loading', () => {
    it('joins the organization when reading the profile for a user', async () => {
      await provider.findByUserId(USER_ID);

      expect(profileRepo.findOne).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        relations: ['organization'],
      });
    });

    it('joins the organization when an existing profile is fetched or created', async () => {
      await provider.getOrCreateForUser(USER_ID);

      expect(profileRepo.findOne).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        relations: ['organization'],
      });
      expect(profileRepo.save).not.toHaveBeenCalled();
    });
  });
});
