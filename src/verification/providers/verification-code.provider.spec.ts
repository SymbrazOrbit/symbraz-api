import { createHash } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { VerificationCodeProvider } from './verification-code.provider';
import { VerificationCode } from '../entities/verification-code.entity';
import { VerificationType } from '../enums/verification-type.enum';

describe('VerificationCodeProvider', () => {
  const USER_ID = 'user-1';
  const CODE = '123456';
  const NOW = new Date();

  let provider: VerificationCodeProvider;
  let queryBuilder: {
    update: jest.Mock;
    set: jest.Mock;
    where: jest.Mock;
    andWhere: jest.Mock;
    execute: jest.Mock;
  };
  let repo: {
    findOne: jest.Mock;
    createQueryBuilder: jest.Mock;
    update: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };

  function futureEntry(
    overrides: Partial<VerificationCode> = {},
  ): VerificationCode {
    return {
      id: 'code-1',
      userId: USER_ID,
      type: VerificationType.EMAIL,
      codeHash: createHash('sha256').update(CODE).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
      consumedAt: null,
      attempts: 0,
      ...overrides,
    } as VerificationCode;
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(NOW);

    queryBuilder = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      execute: jest.fn(),
    };
    repo = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn(),
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationCodeProvider,
        { provide: getRepositoryToken(VerificationCode), useValue: repo },
      ],
    }).compile();

    provider = module.get(VerificationCodeProvider);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('rejects when there is no pending code', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      provider.verify(USER_ID, VerificationType.EMAIL, CODE),
    ).rejects.toThrow('No pending verification code');
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('rejects an expired code without consuming an attempt', async () => {
    repo.findOne.mockResolvedValue(
      futureEntry({ expiresAt: new Date(Date.now() - 1) }),
    );

    await expect(
      provider.verify(USER_ID, VerificationType.EMAIL, CODE),
    ).rejects.toThrow('Verification code has expired');
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('atomically increments attempts and rejects a wrong code', async () => {
    repo.findOne.mockResolvedValue(futureEntry());
    queryBuilder.execute.mockResolvedValueOnce({ affected: 1 });

    await expect(
      provider.verify(USER_ID, VerificationType.EMAIL, '000000'),
    ).rejects.toThrow('Invalid verification code');

    expect(queryBuilder.set).toHaveBeenCalledWith({
      attempts: expect.any(Function) as unknown,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'attempts < :maxAttempts',
      { maxAttempts: 5 },
    );
    expect(queryBuilder.execute).toHaveBeenCalledTimes(1);
  });

  it('rejects even a matching code once MAX_ATTEMPTS is reached', async () => {
    repo.findOne.mockResolvedValue(futureEntry({ attempts: 5 }));
    queryBuilder.execute.mockResolvedValueOnce({ affected: 0 });

    await expect(
      provider.verify(USER_ID, VerificationType.EMAIL, CODE),
    ).rejects.toThrow('Too many attempts, request a new code');

    expect(queryBuilder.execute).toHaveBeenCalledTimes(1);
    expect(repo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: USER_ID,
          type: VerificationType.EMAIL,
          consumedAt: null,
        },
      }),
    );
  });

  it('increments attempts and consumes a matching code', async () => {
    repo.findOne.mockResolvedValue(futureEntry());
    queryBuilder.execute
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 1 });

    await expect(
      provider.verify(USER_ID, VerificationType.EMAIL, CODE),
    ).resolves.toBeUndefined();

    expect(queryBuilder.set).toHaveBeenNthCalledWith(1, {
      attempts: expect.any(Function) as unknown,
    });
    expect(queryBuilder.set).toHaveBeenNthCalledWith(2, {
      consumedAt: NOW,
    });
    expect(queryBuilder.execute).toHaveBeenCalledTimes(2);
  });

  it('rejects when the code was consumed between lookup and verification', async () => {
    repo.findOne.mockResolvedValue(futureEntry());
    queryBuilder.execute
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 0 });

    await expect(
      provider.verify(USER_ID, VerificationType.EMAIL, CODE),
    ).rejects.toThrow('No pending verification code');
  });
});
