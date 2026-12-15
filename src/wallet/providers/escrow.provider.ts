import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { WalletCoreProvider } from './wallet-core.provider';
import { EscrowHold } from '../entities/escrow-hold.entity';
import { Wallet } from '../entities/wallet.entity';
import { WalletTransaction } from '../entities/wallet-transaction.entity';
import { WalletStatus } from '../enums/wallet-status.enum';
import { EscrowStatus } from '../enums/escrow-status.enum';
import { EscrowReleaseTrigger } from '../enums/escrow-release-trigger.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import { TransactionStatus } from '../enums/transaction-status.enum';
import { PaymentMethod } from '../enums/payment-method.enum';
import { CurrencyCode } from '../enums/currency-code.enum';
import { MoneyUtil } from '../../common/utils/money.util';

@Injectable()
export class EscrowProvider {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly coreProvider: WalletCoreProvider,
  ) {}

  async createHold(
    params: {
      payerWalletId: string;
      payeeWalletId: string;
      currency: CurrencyCode;
      amount: string;
      commissionPercent: number;
      relatedEntityType: string;
      relatedEntityId: string;
      autoReleaseAt?: Date;
    },
    manager?: EntityManager,
  ): Promise<EscrowHold> {
    if (params.payerWalletId === params.payeeWalletId) {
      throw new BadRequestException('Payer and payee wallets must differ');
    }

    if (!MoneyUtil.isPositive(params.amount)) {
      throw new BadRequestException('Escrow amount must be positive');
    }

    if (params.commissionPercent < 0 || params.commissionPercent > 100) {
      throw new BadRequestException(
        'Commission percent must be between 0 and 100',
      );
    }

    if (manager) {
      return this.createHoldWithManager(manager, params);
    }

    return this.dataSource.transaction((transactionManager) =>
      this.createHoldWithManager(transactionManager, params),
    );
  }

  private async createHoldWithManager(
    manager: EntityManager,
    params: {
      payerWalletId: string;
      payeeWalletId: string;
      currency: CurrencyCode;
      amount: string;
      commissionPercent: number;
      relatedEntityType: string;
      relatedEntityId: string;
      autoReleaseAt?: Date;
    },
  ): Promise<EscrowHold> {
    const payerWallet = await manager.findOne(Wallet, {
      where: { id: params.payerWalletId },
    });

    if (!payerWallet || payerWallet.status !== WalletStatus.ACTIVE) {
      throw new BadRequestException('Payer wallet not found or not active');
    }

    const payerBalance = await this.coreProvider.getOrCreateBalanceLocked(
      manager,
      params.payerWalletId,
      params.currency,
    );

    if (!MoneyUtil.isGreaterThanOrEqual(payerBalance.balance, params.amount)) {
      throw new BadRequestException('Insufficient balance to fund escrow');
    }

    payerBalance.balance = MoneyUtil.subtract(
      payerBalance.balance,
      params.amount,
    );
    await manager.save(payerBalance);

    const commissionAmount = MoneyUtil.percentageOf(
      params.amount,
      params.commissionPercent,
    );

    const hold = await manager.save(
      manager.create(EscrowHold, {
        payerWalletId: params.payerWalletId,
        payeeWalletId: params.payeeWalletId,
        currency: params.currency,
        amount: params.amount,
        commissionAmount,
        status: EscrowStatus.HELD,
        relatedEntityType: params.relatedEntityType,
        relatedEntityId: params.relatedEntityId,
        autoReleaseAt: params.autoReleaseAt,
      }),
    );

    await manager.save(
      manager.create(WalletTransaction, {
        walletId: params.payerWalletId,
        type: TransactionType.ESCROW_HOLD,
        currency: params.currency,
        amount: params.amount,
        balanceAfter: payerBalance.balance,
        status: TransactionStatus.COMPLETED,
        paymentMethod: PaymentMethod.INTERNAL,
        counterpartyWalletId: params.payeeWalletId,
        escrowHoldId: hold.id,
      }),
    );

    return hold;
  }

  async release(
    escrowHoldId: string,
    trigger: EscrowReleaseTrigger,
  ): Promise<EscrowHold> {
    return this.dataSource.transaction(async (manager) => {
      const hold = await manager.findOne(EscrowHold, {
        where: { id: escrowHoldId },
      });

      if (!hold) {
        throw new NotFoundException('Escrow hold not found');
      }

      if (
        hold.status === EscrowStatus.RELEASED &&
        hold.releaseTrigger === trigger
      ) {
        return hold;
      }

      if (
        hold.status !== EscrowStatus.HELD &&
        hold.status !== EscrowStatus.DISPUTED
      ) {
        throw new BadRequestException(
          'Escrow hold is not in a releasable state',
        );
      }

      const payeeWallet = await manager.findOne(Wallet, {
        where: { id: hold.payeeWalletId },
      });

      if (!payeeWallet) {
        throw new NotFoundException('Payee wallet not found');
      }

      const payeeBalance = await this.coreProvider.getOrCreateBalanceLocked(
        manager,
        hold.payeeWalletId,
        hold.currency,
      );

      const netAmount = MoneyUtil.subtract(hold.amount, hold.commissionAmount);
      payeeBalance.balance = MoneyUtil.add(payeeBalance.balance, netAmount);
      await manager.save(payeeBalance);

      hold.status = EscrowStatus.RELEASED;
      hold.releaseTrigger = trigger;
      hold.releasedAt = new Date();
      await manager.save(hold);

      await manager.save(
        manager.create(WalletTransaction, {
          walletId: hold.payeeWalletId,
          type: TransactionType.ESCROW_RELEASE,
          currency: hold.currency,
          amount: netAmount,
          balanceAfter: payeeBalance.balance,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.INTERNAL,
          counterpartyWalletId: hold.payerWalletId,
          escrowHoldId: hold.id,
          description: `Escrow release, commission ${hold.commissionAmount} ${hold.currency} withheld`,
        }),
      );

      return hold;
    });
  }

  async refund(escrowHoldId: string, reason?: string): Promise<EscrowHold> {
    return this.dataSource.transaction(async (manager) => {
      const hold = await manager.findOne(EscrowHold, {
        where: { id: escrowHoldId },
      });

      if (!hold) {
        throw new NotFoundException('Escrow hold not found');
      }

      if (
        hold.status !== EscrowStatus.HELD &&
        hold.status !== EscrowStatus.DISPUTED
      ) {
        throw new BadRequestException(
          'Escrow hold is not in a refundable state',
        );
      }

      const payerBalance = await this.coreProvider.getOrCreateBalanceLocked(
        manager,
        hold.payerWalletId,
        hold.currency,
      );

      payerBalance.balance = MoneyUtil.add(payerBalance.balance, hold.amount);
      await manager.save(payerBalance);

      hold.status = EscrowStatus.REFUNDED;
      hold.disputeReason = reason ?? hold.disputeReason;
      await manager.save(hold);

      await manager.save(
        manager.create(WalletTransaction, {
          walletId: hold.payerWalletId,
          type: TransactionType.ESCROW_REFUND,
          currency: hold.currency,
          amount: hold.amount,
          balanceAfter: payerBalance.balance,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.INTERNAL,
          counterpartyWalletId: hold.payeeWalletId,
          escrowHoldId: hold.id,
          description: reason,
        }),
      );

      return hold;
    });
  }

  async markDisputed(
    escrowHoldId: string,
    reason: string,
    manager?: EntityManager,
  ): Promise<EscrowHold> {
    const repository = manager
      ? manager.getRepository(EscrowHold)
      : this.dataSource.getRepository(EscrowHold);
    const hold = await repository.findOne({
      where: { id: escrowHoldId },
    });

    if (!hold) {
      throw new NotFoundException('Escrow hold not found');
    }

    if (hold.status !== EscrowStatus.HELD) {
      throw new BadRequestException('Only a held escrow can be disputed');
    }

    hold.status = EscrowStatus.DISPUTED;
    hold.disputeReason = reason;

    return repository.save(hold);
  }

  async findById(id: string): Promise<EscrowHold> {
    const hold = await this.dataSource
      .getRepository(EscrowHold)
      .findOne({ where: { id } });

    if (!hold) {
      throw new NotFoundException('Escrow hold not found');
    }

    return hold;
  }
}
