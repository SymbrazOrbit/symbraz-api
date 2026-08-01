import { Injectable } from '@nestjs/common';
import { WalletCoreProvider } from './providers/wallet-core.provider';
import { WalletLedgerProvider } from './providers/wallet-ledger.provider';
import { EscrowProvider } from './providers/escrow.provider';
import { UserService } from '../user/user.service';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { Wallet } from './entities/wallet.entity';
import { WalletBalance } from './entities/wallet-balance.entity';
import { CurrencyCode } from './enums/currency-code.enum';
import { EscrowHold } from './entities/escrow-hold.entity';
import { EscrowReleaseTrigger } from './enums/escrow-release-trigger.enum';

@Injectable()
export class WalletService {
  constructor(
    private readonly coreProvider: WalletCoreProvider,
    private readonly ledgerProvider: WalletLedgerProvider,
    private readonly escrowProvider: EscrowProvider,
    private readonly userService: UserService,
  ) {}

  async getMyWallet(userId: string): Promise<Wallet> {
    return this.coreProvider.getOrCreateForUser(userId);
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
  ): Promise<WalletTransaction> {
    const wallet = await this.coreProvider.getOrCreateForUser(userId);
    return this.ledgerProvider.initiateDeposit(
      wallet.id,
      currency,
      amount,
      description,
    );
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

  async createEscrowHold(params: {
    payerUserId: string;
    payeeUserId: string;
    currency: CurrencyCode;
    amount: string;
    commissionPercent: number;
    relatedEntityType: string;
    relatedEntityId: string;
    autoReleaseAt?: Date;
  }): Promise<EscrowHold> {
    const payerWallet = await this.coreProvider.getOrCreateForUser(
      params.payerUserId,
    );
    const payeeWallet = await this.coreProvider.getOrCreateForUser(
      params.payeeUserId,
    );

    return this.escrowProvider.createHold({
      payerWalletId: payerWallet.id,
      payeeWalletId: payeeWallet.id,
      currency: params.currency,
      amount: params.amount,
      commissionPercent: params.commissionPercent,
      relatedEntityType: params.relatedEntityType,
      relatedEntityId: params.relatedEntityId,
      autoReleaseAt: params.autoReleaseAt,
    });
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

  async disputeEscrow(id: string, reason: string): Promise<EscrowHold> {
    return this.escrowProvider.markDisputed(id, reason);
  }

  async getEscrowHold(id: string): Promise<EscrowHold> {
    return this.escrowProvider.findById(id);
  }
}
