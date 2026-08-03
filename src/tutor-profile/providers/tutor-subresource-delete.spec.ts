import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TutorEducation } from '../entities/tutor-education.entity';
import { TutorCertification } from '../entities/tutor-certification.entity';
import { TutorWorkExperience } from '../entities/tutor-work-experience.entity';
import { TutorPortfolioItem } from '../entities/tutor-portfolio-item.entity';
import { TutorProfile } from '../entities/tutor-profile.entity';
import { TutorEducationProvider } from './tutor-education.provider';
import { TutorCertificationProvider } from './tutor-certification.provider';
import { TutorWorkExperienceProvider } from './tutor-work-experience.provider';
import { TutorPortfolioProvider } from './tutor-portfolio.provider';

describe('Tutor sub-resource delete ownership', () => {
  const OWNER_ID = 'owner-1';
  const STRANGER_ID = 'stranger-1';
  const PROFILE_ID = 'profile-1';
  const ownedProfile = { id: PROFILE_ID, userId: OWNER_ID } as TutorProfile;

  let educationProvider: TutorEducationProvider;
  let certificationProvider: TutorCertificationProvider;
  let workExperienceProvider: TutorWorkExperienceProvider;
  let portfolioProvider: TutorPortfolioProvider;

  let educationRepo: { findOne: jest.Mock; remove: jest.Mock };
  let certificationRepo: { findOne: jest.Mock; remove: jest.Mock };
  let workExperienceRepo: { findOne: jest.Mock; remove: jest.Mock };
  let portfolioRepo: { findOne: jest.Mock; remove: jest.Mock };
  let profileRepo: { findOne: jest.Mock };

  beforeEach(async () => {
    educationRepo = { findOne: jest.fn(), remove: jest.fn() };
    certificationRepo = { findOne: jest.fn(), remove: jest.fn() };
    workExperienceRepo = { findOne: jest.fn(), remove: jest.fn() };
    portfolioRepo = { findOne: jest.fn(), remove: jest.fn() };
    profileRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TutorEducationProvider,
        TutorCertificationProvider,
        TutorWorkExperienceProvider,
        TutorPortfolioProvider,
        {
          provide: getRepositoryToken(TutorEducation),
          useValue: educationRepo,
        },
        {
          provide: getRepositoryToken(TutorCertification),
          useValue: certificationRepo,
        },
        {
          provide: getRepositoryToken(TutorWorkExperience),
          useValue: workExperienceRepo,
        },
        {
          provide: getRepositoryToken(TutorPortfolioItem),
          useValue: portfolioRepo,
        },
        { provide: getRepositoryToken(TutorProfile), useValue: profileRepo },
      ],
    }).compile();

    educationProvider = module.get(TutorEducationProvider);
    certificationProvider = module.get(TutorCertificationProvider);
    workExperienceProvider = module.get(TutorWorkExperienceProvider);
    portfolioProvider = module.get(TutorPortfolioProvider);
  });

  const cases = [
    {
      label: 'education entry',
      provider: () => educationProvider,
      repo: () => educationRepo,
      entryId: 'edu-1',
    },
    {
      label: 'certification entry',
      provider: () => certificationProvider,
      repo: () => certificationRepo,
      entryId: 'cert-1',
    },
    {
      label: 'work experience entry',
      provider: () => workExperienceProvider,
      repo: () => workExperienceRepo,
      entryId: 'work-1',
    },
    {
      label: 'portfolio item',
      provider: () => portfolioProvider,
      repo: () => portfolioRepo,
      entryId: 'port-1',
    },
  ];

  for (const c of cases) {
    describe(c.label, () => {
      const entry = { id: c.entryId, tutorProfileId: PROFILE_ID };

      it('removes an entry owned by the caller', async () => {
        c.repo().findOne.mockResolvedValue(entry);
        profileRepo.findOne.mockResolvedValue(ownedProfile);

        await c.provider().remove(c.entryId, OWNER_ID);

        expect(c.repo().remove).toHaveBeenCalledWith(entry);
      });

      it('throws ForbiddenException for an entry owned by another tutor and does not remove it', async () => {
        c.repo().findOne.mockResolvedValue(entry);
        profileRepo.findOne.mockResolvedValue(ownedProfile);

        await expect(
          c.provider().remove(c.entryId, STRANGER_ID),
        ).rejects.toThrow(ForbiddenException);
        expect(c.repo().remove).not.toHaveBeenCalled();
      });

      it('throws NotFoundException when the entry does not exist', async () => {
        c.repo().findOne.mockResolvedValue(null);

        await expect(c.provider().remove(c.entryId, OWNER_ID)).rejects.toThrow(
          NotFoundException,
        );
        expect(c.repo().remove).not.toHaveBeenCalled();
      });
    });
  }
});
