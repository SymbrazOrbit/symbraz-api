import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EscrowProvider } from './escrow.provider';
import { WalletCoreProvider } from './wallet-core.provider';
import { TutorProfileService } from '../../tutor-profile/tutor-profile.service';
import { EscrowStatus } from '../enums/escrow-status.enum';
import { EscrowReleaseTrigger } from '../enums/escrow-release-trigger.enum';

describe('EscrowProvider', () => {
  const PAYEE_USER_ID = 'payee-user-1';
  const HOLD_ID = 'hold-1';

  let provider: EscrowProvider;
  let tutorProfileService: {
    assertKycVerified: jest.Mock;
  };
  let coreProvider: {
    getOrCreateBalanceLocked: jest.Mock;
  };

  const manager = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  function hold(
    overrides: Partial<{ payeeWalletId: string; status: EscrowStatus }> = {},
  ) {
    return {
      id: HOLD_ID,
      payerWalletId: 'payer-wallet-1',
      payeeWalletId: 'payee-wallet-1',
      amount: '100.00',
      commissionAmount: '5.00',
      currency: 'USD',
      status: EscrowStatus.HELD,
      ...overrides,
    };
  }

  beforeEach(async () => {
    jest.clearAllMocks();

    tutorProfileService = {
      assertKycVerified: jest.fn(() => Promise.resolve()),
    };

    coreProvider = {
      getOrCreateBalanceLocked: jest.fn(() =>
        Promise.resolve({ balance: '0.00' }),
      ),
    };

    const dataSource = {
      transaction: jest.fn((callback: (m: typeof manager) => unknown) =>
        callback(manager),
      ),
    } as unknown as DataSource;

    manager.findOne.mockImplementation(
      (entity: unknown, options: { where: { id: string } }) => {
        if (entity === undefined) {
          return Promise.resolve(undefined);
        }
        const entityName = typeof entity === 'function' ? entity.name : '';
        if (entityName === 'EscrowHold') {
          const current = hold();
          return Promise.resolve(
            options.where.id === current.id ? current : null,
          );
        }
        if (entityName === 'Wallet') {
          return Promise.resolve({
            id: options.where.id,
            userId: PAYEE_USER_ID,
          });
        }
        return Promise.resolve(null);
      },
    );

    manager.save.mockImplementation((entity: object) =>
      Promise.resolve(entity),
    );
    manager.create.mockImplementation((_entity: unknown, data: object) => data);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EscrowProvider,
        { provide: DataSource, useValue: dataSource },
        { provide: WalletCoreProvider, useValue: coreProvider },
        { provide: TutorProfileService, useValue: tutorProfileService },
      ],
    }).compile();

    provider = module.get(EscrowProvider);
  });

  describe('release', () => {
    it('releases escrow to a KYC-verified payee', async () => {
      const result = await provider.release(
        HOLD_ID,
        EscrowReleaseTrigger.SESSION_COMPLETED,
      );

      expect(tutorProfileService.assertKycVerified).toHaveBeenCalledWith(
        PAYEE_USER_ID,
        'Tutor KYC verification is required before receiving payment',
      );
      expect(result.status).toBe(EscrowStatus.RELEASED);
      expect(result.releaseTrigger).toBe(
        EscrowReleaseTrigger.SESSION_COMPLETED,
      );
    });

    it('refuses to release when the payee is not KYC-verified', async () => {
      tutorProfileService.assertKycVerified.mockRejectedValueOnce(
        new ForbiddenException(
          'Tutor KYC verification is required before receiving payment',
        ),
      );

      await expect(
        provider.release(HOLD_ID, EscrowReleaseTrigger.SESSION_COMPLETED),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws when the payee wallet cannot be found', async () => {
      manager.findOne.mockImplementation((entity: unknown) => {
        const entityName = typeof entity === 'function' ? entity.name : '';
        if (entityName === 'Wallet') {
          return Promise.resolve(null);
        }
        return Promise.resolve(hold());
      });

      await expect(
        provider.release(HOLD_ID, EscrowReleaseTrigger.SESSION_COMPLETED),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws when the hold is not in a releasable state', async () => {
      manager.findOne.mockImplementation((entity: unknown) => {
        const entityName = typeof entity === 'function' ? entity.name : '';
        if (entityName === 'EscrowHold') {
          return Promise.resolve(hold({ status: EscrowStatus.REFUNDED }));
        }
        return Promise.resolve({ id: 'payee-wallet-1', userId: PAYEE_USER_ID });
      });

      await expect(
        provider.release(HOLD_ID, EscrowReleaseTrigger.SESSION_COMPLETED),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
