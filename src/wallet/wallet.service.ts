import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { EntityManager } from 'typeorm';
import { WalletCoreProvider } from './providers/wallet-core.provider';
import { WalletLedgerProvider } from './providers/wallet-ledger.provider';
import { EscrowProvider } from './providers/escrow.provider';
import { GatewayWebhookProvider } from './providers/gateway-webhook.provider';
import { PaystackClientProvider } from './providers/paystack-client.provider';
import { InitiateDepositResponseDto } from './dtos/initiate-deposit-response.dto';
import { PaystackPaymentDetails } from './interfaces/paystack.interface';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { Wallet } from './entities/wallet.entity';
import { WalletBalance } from './entities/wallet-balance.entity';
import { CurrencyCode } from './enums/currency-code.enum';
import { EscrowHold } from './entities/escrow-hold.entity';
import { EscrowReleaseTrigger } from './enums/escrow-release-trigger.enum';
import { GatewayProvider } from './enums/gateway-provider.enum';
import { TransactionType } from './enums/transaction-type.enum';
import { TransactionStatus } from './enums/transaction-status.enum';
import { AuditLogProvider } from '../admin/providers/audit-log.provider';

const MINOR_UNIT_FACTOR = new Decimal(100);
const SYSTEM_ACTOR_USER_ID = 'system';
const TERMINAL_FAILURE_STATUSES = ['failed', 'reversed'];

@Injectable()
export class WalletService {
  constructor(
    private readonly coreProvider: WalletCoreProvider,
    private readonly ledgerProvider: WalletLedgerProvider,
    private readonly escrowProvider: EscrowProvider,
    private readonly gatewayWebhookProvider: GatewayWebhookProvider,
    private readonly auditLogProvider: AuditLogProvider,
    private readonly paystackClientProvider: PaystackClientProvider,
  ) {}

  async getMyWallet(userId: string): Promise<Wallet> {
    return this.coreProvider.getOrCreateForUser(userId);
  }

  async getWalletOwnerId(walletId: string): Promise<string> {
    const wallet = await this.coreProvider.findById(walletId);
    return wallet.userId;
  }

  async getMyBalances(userId: string): Promise<WalletBalance[]> {
    const wallet = await this.coreProvider.getOrCreateForUser(userId);
    return this.coreProvider.listBalances(wallet.id);
  }

  async getMyTransactions(
    userId: string,
    filters: {
      currency?: CurrencyCode;
      type?: string;
      status?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ): Promise<WalletTransaction[]> {
    const wallet = await this.coreProvider.getOrCreateForUser(userId);
    return this.coreProvider.listTransactions(wallet.id, filters);
  }

  async initiateDeposit(
    userId: string,
    currency: CurrencyCode,
    amount: string,
    description?: string,
  ): Promise<InitiateDepositResponseDto> {
    const wallet = await this.coreProvider.getOrCreateForUser(userId);
    const initiated = await this.ledgerProvider.initiateDeposit(
      wallet.id,
      userId,
      currency,
      amount,
      description,
    );

    return Object.assign(new InitiateDepositResponseDto(), {
      transaction: initiated.transaction,
      authorizationUrl: initiated.authorizationUrl,
      accessCode: initiated.accessCode,
      reference: initiated.reference,
    });
  }

  async verifyDeposit(
    userId: string,
    reference: string,
  ): Promise<WalletTransaction> {
    const transaction = await this.ledgerProvider.findByGatewayReference(
      reference,
      TransactionType.DEPOSIT,
    );

    if (!transaction) {
      throw new NotFoundException('Deposit transaction not found');
    }

    const wallet = await this.coreProvider.findById(transaction.walletId);

    if (wallet.userId !== userId) {
      throw new ForbiddenException('You do not own this transaction');
    }

    if (transaction.status !== TransactionStatus.PENDING) {
      return transaction;
    }

    const verification =
      await this.paystackClientProvider.verifyTransaction(reference);

    if (!verification.status || !verification.data) {
      throw new BadGatewayException('Unable to verify payment with gateway');
    }

    if (verification.data.reference !== reference) {
      throw new BadGatewayException('Gateway reference mismatch');
    }

    const gatewayStatus = verification.data.status;
    const succeeded = gatewayStatus === 'success';

    if (!succeeded && !TERMINAL_FAILURE_STATUSES.includes(gatewayStatus)) {
      // abandoned / ongoing / pending / processing / queued:
      // the customer may still complete payment, so keep it pending.
      return transaction;
    }

    const payment: PaystackPaymentDetails = {
      amountMinorUnits: verification.data.amountMinorUnits,
      currency: verification.data.currency,
    };

    try {
      return await this.applyGatewayDeposit(
        transaction,
        reference,
        succeeded,
        payment,
        userId,
        GatewayProvider.PAYSTACK,
      );
    } catch (error) {
      if (this.isAlreadyProcessedError(error)) {
        return this.ledgerProvider.findById(transaction.id);
      }

      throw error;
    }
  }

  async confirmDeposit(
    transactionId: string,
    succeeded: boolean,
    gatewayReference: string,
  ): Promise<WalletTransaction> {
    return this.ledgerProvider.confirmDeposit(
      transactionId,
      succeeded,
      gatewayReference,
    );
  }

  async requestWithdrawal(
    userId: string,
    currency: CurrencyCode,
    amount: string,
    description?: string,
  ): Promise<WalletTransaction> {
    const wallet = await this.coreProvider.getOrCreateForUser(userId);
    return this.ledgerProvider.requestWithdrawal(
      wallet.id,
      currency,
      amount,
      description,
    );
  }

  async confirmWithdrawal(
    transactionId: string,
    succeeded: boolean,
    gatewayReference?: string,
  ): Promise<WalletTransaction> {
    return this.ledgerProvider.confirmWithdrawal(
      transactionId,
      succeeded,
      gatewayReference,
    );
  }

  async confirmDepositManually(
    transactionId: string,
    succeeded: boolean,
    gatewayReference: string,
    actorUserId: string,
  ): Promise<WalletTransaction> {
    const before = await this.ledgerProvider.findById(transactionId);
    const transaction = await this.confirmDeposit(
      transactionId,
      succeeded,
      gatewayReference,
    );

    await this.auditLogProvider.record({
      actorUserId,
      action: 'manual_deposit_confirmed',
      targetType: 'wallet_transaction',
      targetId: transactionId,
      before: {
        status: before.status,
        gatewayReference: before.gatewayReference,
      },
      after: {
        succeeded,
        status: transaction.status,
        gatewayReference: transaction.gatewayReference,
        balanceAfter: transaction.balanceAfter,
      },
    });

    return transaction;
  }

  async confirmWithdrawalManually(
    transactionId: string,
    succeeded: boolean,
    actorUserId: string,
    gatewayReference?: string,
  ): Promise<WalletTransaction> {
    const before = await this.ledgerProvider.findById(transactionId);
    const transaction = await this.confirmWithdrawal(
      transactionId,
      succeeded,
      gatewayReference,
    );

    await this.auditLogProvider.record({
      actorUserId,
      action: 'manual_withdrawal_confirmed',
      targetType: 'wallet_transaction',
      targetId: transactionId,
      before: {
        status: before.status,
        gatewayReference: before.gatewayReference,
      },
      after: {
        succeeded,
        status: transaction.status,
        gatewayReference: transaction.gatewayReference,
        balanceAfter: transaction.balanceAfter,
      },
    });

    return transaction;
  }

  /**
   * Entry point for the verified gateway webhook endpoints. The signature
   * has already been checked by {@link GatewayWebhookProvider} here, so the
   * ledger only sees events a real gateway produced. Idempotent: duplicate
   * or already-processed events are acknowledged without further changes.
   */
  async handleGatewayWebhook(
    gateway: GatewayProvider,
    signature: string | undefined,
    rawBody: Buffer,
  ): Promise<{ received: boolean }> {
    const event = this.gatewayWebhookProvider.verifyAndParse(
      gateway,
      signature,
      rawBody,
    );

    if (!event) {
      return { received: true };
    }

    const type =
      event.kind === 'deposit'
        ? TransactionType.DEPOSIT
        : TransactionType.WITHDRAWAL;
    const transaction = await this.ledgerProvider.findByGatewayReference(
      event.gatewayReference,
      type,
    );

    if (!transaction || transaction.status !== TransactionStatus.PENDING) {
      return { received: true };
    }

    try {
      if (event.kind === 'deposit') {
        await this.applyGatewayDeposit(
          transaction,
          event.gatewayReference,
          event.succeeded,
          event.payment,
          SYSTEM_ACTOR_USER_ID,
          gateway,
        );
      } else {
        await this.confirmWithdrawal(
          transaction.id,
          event.succeeded,
          event.gatewayReference,
        );
      }
    } catch (error) {
      if (!this.isAlreadyProcessedError(error)) {
        throw error;
      }
    }

    return { received: true };
  }

  private async applyGatewayDeposit(
    transaction: WalletTransaction,
    reference: string,
    succeeded: boolean,
    payment: PaystackPaymentDetails | undefined,
    actorUserId: string,
    gateway: GatewayProvider,
  ): Promise<WalletTransaction> {
    if (succeeded && gateway === GatewayProvider.PAYSTACK) {
      if (!payment) {
        throw new BadGatewayException(
          'Payment gateway response is missing payment details',
        );
      }

      const paidAmount = new Decimal(payment.amountMinorUnits).dividedBy(
        MINOR_UNIT_FACTOR,
      );
      const expectedAmount = new Decimal(transaction.amount);

      if (
        !paidAmount.eq(expectedAmount) ||
        payment.currency !== transaction.currency
      ) {
        await this.auditLogProvider.record({
          actorUserId,
          action: 'deposit_amount_mismatch',
          targetType: 'wallet_transaction',
          targetId: transaction.id,
          before: {
            status: transaction.status,
            amount: transaction.amount,
            currency: transaction.currency,
            gatewayReference: transaction.gatewayReference,
          },
          after: {
            status: TransactionStatus.FAILED,
            expectedAmount: transaction.amount,
            expectedCurrency: transaction.currency,
            paidAmount: paidAmount.toFixed(2),
            paidCurrency: payment.currency,
            gatewayReference: reference,
          },
        });

        return this.confirmDeposit(transaction.id, false, reference);
      }
    }

    return this.confirmDeposit(transaction.id, succeeded, reference);
  }

  private isAlreadyProcessedError(error: unknown): boolean {
    return (
      error instanceof BadRequestException &&
      [
        'Deposit transaction is not pending',
        'Withdrawal transaction is not pending',
      ].includes(error.message)
    );
  }

  async transfer(
    fromUserId: string,
    toUserId: string,
    currency: CurrencyCode,
    amount: string,
    description?: string,
  ): Promise<{ outgoing: WalletTransaction; incoming: WalletTransaction }> {
    const fromWallet = await this.coreProvider.getOrCreateForUser(fromUserId);
    const toWallet = await this.coreProvider.getOrCreateForUser(toUserId);

    return this.ledgerProvider.transfer(
      fromWallet.id,
      toWallet.id,
      currency,
      amount,
      description,
    );
  }

  async getAvailableBalance(
    userId: string,
    currency: CurrencyCode,
  ): Promise<string> {
    const wallet = await this.coreProvider.findByUserId(userId);
    if (!wallet) {
      return '0.00';
    }

    const balance = await this.coreProvider.findBalance(wallet.id, currency);
    return balance?.balance ?? '0.00';
  }

  async createEscrowHold(
    params: {
      payerUserId: string;
      payeeUserId: string;
      currency: CurrencyCode;
      amount: string;
      commissionPercent: number;
      relatedEntityType: string;
      relatedEntityId: string;
      autoReleaseAt?: Date;
    },
    manager?: EntityManager,
  ): Promise<EscrowHold> {
    const payerWallet = await this.coreProvider.getOrCreateForUser(
      params.payerUserId,
      manager,
    );
    const payeeWallet = await this.coreProvider.getOrCreateForUser(
      params.payeeUserId,
      manager,
    );

    return this.escrowProvider.createHold(
      {
        payerWalletId: payerWallet.id,
        payeeWalletId: payeeWallet.id,
        currency: params.currency,
        amount: params.amount,
        commissionPercent: params.commissionPercent,
        relatedEntityType: params.relatedEntityType,
        relatedEntityId: params.relatedEntityId,
        autoReleaseAt: params.autoReleaseAt,
      },
      manager,
    );
  }

  async releaseEscrow(
    id: string,
    trigger: EscrowReleaseTrigger,
  ): Promise<EscrowHold> {
    return this.escrowProvider.release(id, trigger);
  }

  async refundEscrow(id: string, reason?: string): Promise<EscrowHold> {
    return this.escrowProvider.refund(id, reason);
  }

  async disputeEscrow(
    id: string,
    reason: string,
    manager?: EntityManager,
  ): Promise<EscrowHold> {
    return this.escrowProvider.markDisputed(id, reason, manager);
  }

  async getEscrowHold(id: string): Promise<EscrowHold> {
    return this.escrowProvider.findById(id);
  }
}
