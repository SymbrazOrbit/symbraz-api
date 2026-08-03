import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { WalletCoreProvider } from './wallet-core.provider';
import { GatewayRoutingProvider } from './gateway-routing.provider';
import { GatewayWebhookProvider } from './gateway-webhook.provider';
import { WalletTransaction } from '../entities/wallet-transaction.entity';
import { Wallet } from '../entities/wallet.entity';
import { WalletStatus } from '../enums/wallet-status.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import { TransactionStatus } from '../enums/transaction-status.enum';
import { PaymentMethod } from '../enums/payment-method.enum';
import { CurrencyCode } from '../enums/currency-code.enum';
import { MoneyUtil } from '../../common/utils/money.util';

@Injectable()
export class WalletLedgerProvider {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly coreProvider: WalletCoreProvider,
    private readonly gatewayRoutingProvider: GatewayRoutingProvider,
    private readonly gatewayWebhookProvider: GatewayWebhookProvider,
  ) {}

  async initiateDeposit(
    walletId: string,
    currency: CurrencyCode,
    amount: string,
    description?: string,
  ): Promise<WalletTransaction> {
    this.gatewayRoutingProvider.assertSupported(currency);

    if (!MoneyUtil.isPositive(amount)) {
      throw new BadRequestException('Deposit amount must be positive');
    }

    return this.dataSource.transaction(async (manager) => {
      const wallet = await this.getActiveWallet(manager, walletId);
      const gatewayProvider = this.gatewayRoutingProvider.resolve(currency);

      const transaction = manager.create(WalletTransaction, {
        walletId: wallet.id,
        type: TransactionType.DEPOSIT,
        currency,
        amount,
        balanceAfter: '0.00', // set on confirmation, not initiation
        status: TransactionStatus.PENDING,
        paymentMethod: PaymentMethod.PAYMENT_GATEWAY,
        gatewayProvider,
        // Generated up front so the client can pass it to the gateway and
        // the gateway webhook can map the event back to this transaction.
        gatewayReference:
          this.gatewayWebhookProvider.generateGatewayReference(gatewayProvider),
        description,
      });

      return manager.save(transaction);
    });
  }

  /**
   * Looks up the PENDING transaction a gateway webhook event refers to by
   * the reference the gateway echoed back. Returns null when no match, in
   * which case callers should acknowledge the webhook without acting.
   */
  async findByGatewayReference(
    gatewayReference: string,
    type: TransactionType,
  ): Promise<WalletTransaction | null> {
    return this.dataSource.manager.findOne(WalletTransaction, {
      where: { gatewayReference, type },
    });
  }

  /**
   * Intended to be called from a verified gateway webhook handler once that
   * integration exists, NOT directly by a client. Exposed via a normal
   * endpoint for now purely for local testing, flagged in the controller.
   */
  async confirmDeposit(
    transactionId: string,
    succeeded: boolean,
    gatewayReference: string,
  ): Promise<WalletTransaction> {
    return this.dataSource.transaction(async (manager) => {
      const transaction = await manager.findOne(WalletTransaction, {
        where: { id: transactionId },
      });

      if (!transaction) {
        throw new NotFoundException('Deposit transaction not found');
      }

      if (transaction.status !== TransactionStatus.PENDING) {
        throw new BadRequestException('Deposit transaction is not pending');
      }

      transaction.gatewayReference = gatewayReference;

      if (!succeeded) {
        transaction.status = TransactionStatus.FAILED;
        return manager.save(transaction);
      }

      const balance = await this.coreProvider.getOrCreateBalanceLocked(
        manager,
        transaction.walletId,
        transaction.currency,
      );

      balance.balance = MoneyUtil.add(balance.balance, transaction.amount);
      await manager.save(balance);

      transaction.status = TransactionStatus.COMPLETED;
      transaction.balanceAfter = balance.balance;

      return manager.save(transaction);
    });
  }

  async requestWithdrawal(
    walletId: string,
    currency: CurrencyCode,
    amount: string,
    description?: string,
  ): Promise<WalletTransaction> {
    this.gatewayRoutingProvider.assertSupported(currency);

    if (!MoneyUtil.isPositive(amount)) {
      throw new BadRequestException('Withdrawal amount must be positive');
    }

    return this.dataSource.transaction(async (manager) => {
      const wallet = await this.getActiveWallet(manager, walletId);

      const balance = await this.coreProvider.getOrCreateBalanceLocked(
        manager,
        wallet.id,
        currency,
      );

      if (!MoneyUtil.isGreaterThanOrEqual(balance.balance, amount)) {
        throw new BadRequestException('Insufficient balance');
      }

      balance.balance = MoneyUtil.subtract(balance.balance, amount);
      balance.heldBalance = MoneyUtil.add(balance.heldBalance, amount);
      await manager.save(balance);

      const gatewayProvider = this.gatewayRoutingProvider.resolve(currency);

      const transaction = manager.create(WalletTransaction, {
        walletId: wallet.id,
        type: TransactionType.WITHDRAWAL,
        currency,
        amount,
        balanceAfter: balance.balance,
        status: TransactionStatus.PENDING,
        paymentMethod: PaymentMethod.PAYMENT_GATEWAY,
        gatewayProvider,
        gatewayReference:
          this.gatewayWebhookProvider.generateGatewayReference(gatewayProvider),
        description,
      });

      return manager.save(transaction);
    });
  }

  /**
   * Same caveat as confirmDeposit: belongs behind a Finance Administrator
   * permission or a verified gateway webhook once those exist, not open to
   * any authenticated user.
   */
  async confirmWithdrawal(
    transactionId: string,
    succeeded: boolean,
    gatewayReference?: string,
  ): Promise<WalletTransaction> {
    return this.dataSource.transaction(async (manager) => {
      const transaction = await manager.findOne(WalletTransaction, {
        where: { id: transactionId },
      });

      if (!transaction) {
        throw new NotFoundException('Withdrawal transaction not found');
      }

      if (transaction.status !== TransactionStatus.PENDING) {
        throw new BadRequestException('Withdrawal transaction is not pending');
      }

      const balance = await this.coreProvider.getOrCreateBalanceLocked(
        manager,
        transaction.walletId,
        transaction.currency,
      );

      balance.heldBalance = MoneyUtil.subtract(
        balance.heldBalance,
        transaction.amount,
      );

      if (!succeeded) {
        // Funds return to spendable balance, the withdrawal never left.
        balance.balance = MoneyUtil.add(balance.balance, transaction.amount);
        transaction.status = TransactionStatus.FAILED;
      } else {
        transaction.status = TransactionStatus.COMPLETED;
        transaction.gatewayReference = gatewayReference || '';
      }

      await manager.save(balance);

      transaction.balanceAfter = balance.balance;

      return manager.save(transaction);
    });
  }

  async transfer(
    fromWalletId: string,
    toWalletId: string,
    currency: CurrencyCode,
    amount: string,
    description?: string,
  ): Promise<{ outgoing: WalletTransaction; incoming: WalletTransaction }> {
    if (fromWalletId === toWalletId) {
      throw new BadRequestException('Cannot transfer to the same wallet');
    }

    if (!MoneyUtil.isPositive(amount)) {
      throw new BadRequestException('Transfer amount must be positive');
    }

    return this.dataSource.transaction(async (manager) => {
      // Lock both wallets in a consistent order (by id) to avoid deadlocks
      // when two transfers cross paths between the same two wallets.
      const [firstId, secondId] = [fromWalletId, toWalletId].sort();
      await this.getActiveWallet(manager, firstId);
      await this.getActiveWallet(manager, secondId);

      const senderBalance = await this.coreProvider.getOrCreateBalanceLocked(
        manager,
        fromWalletId,
        currency,
      );

      if (!MoneyUtil.isGreaterThanOrEqual(senderBalance.balance, amount)) {
        throw new BadRequestException('Insufficient balance');
      }

      const receiverBalance = await this.coreProvider.getOrCreateBalanceLocked(
        manager,
        toWalletId,
        currency,
      );

      senderBalance.balance = MoneyUtil.subtract(senderBalance.balance, amount);
      receiverBalance.balance = MoneyUtil.add(receiverBalance.balance, amount);

      await manager.save(senderBalance);
      await manager.save(receiverBalance);

      const outgoing = await manager.save(
        manager.create(WalletTransaction, {
          walletId: fromWalletId,
          type: TransactionType.TRANSFER_OUT,
          currency,
          amount,
          balanceAfter: senderBalance.balance,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.INTERNAL,
          counterpartyWalletId: toWalletId,
          description,
        }),
      );

      const incoming = await manager.save(
        manager.create(WalletTransaction, {
          walletId: toWalletId,
          type: TransactionType.TRANSFER_IN,
          currency,
          amount,
          balanceAfter: receiverBalance.balance,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.INTERNAL,
          counterpartyWalletId: fromWalletId,
          description,
        }),
      );

      return { outgoing, incoming };
    });
  }

  private async getActiveWallet(
    manager: DataSource['manager'],
    walletId: string,
  ): Promise<Wallet> {
    const wallet = await manager.findOne(Wallet, { where: { id: walletId } });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    if (wallet.status !== WalletStatus.ACTIVE) {
      throw new BadRequestException('Wallet is not active');
    }

    return wallet;
  }
}
