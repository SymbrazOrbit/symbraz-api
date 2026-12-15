import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Wallet } from '../entities/wallet.entity';
import { WalletBalance } from '../entities/wallet-balance.entity';
import { WalletTransaction } from '../entities/wallet-transaction.entity';
import { CurrencyCode } from '../enums/currency-code.enum';

@Injectable()
export class WalletCoreProvider {
  constructor(
    @InjectRepository(Wallet)
    private readonly walletRepository: Repository<Wallet>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async getOrCreateForUser(
    userId: string,
    manager?: EntityManager,
  ): Promise<Wallet> {
    if (manager) {
      const repository = manager.getRepository(Wallet);
      const existing = await repository.findOne({ where: { userId } });
      if (existing) {
        return existing;
      }

      return repository.save(repository.create({ userId }));
    }

    const existing = await this.walletRepository.findOne({ where: { userId } });

    if (existing) {
      return existing;
    }

    try {
      const wallet = this.walletRepository.create({ userId });
      return await this.walletRepository.save(wallet);
    } catch {
      // Race: another request created it between the check above and here.
      const created = await this.walletRepository.findOne({
        where: { userId },
      });

      if (!created) {
        throw new ConflictException('Failed to provision wallet');
      }

      return created;
    }
  }

  async findByUserId(userId: string): Promise<Wallet | null> {
    return this.walletRepository.findOne({ where: { userId } });
  }

  async findBalance(
    walletId: string,
    currency: CurrencyCode,
  ): Promise<WalletBalance | null> {
    return this.dataSource
      .getRepository(WalletBalance)
      .findOne({ where: { walletId, currency } });
  }

  async findById(id: string): Promise<Wallet> {
    const wallet = await this.walletRepository.findOne({ where: { id } });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return wallet;
  }

  async listBalances(walletId: string): Promise<WalletBalance[]> {
    return this.dataSource
      .getRepository(WalletBalance)
      .find({ where: { walletId } });
  }

  async listTransactions(
    walletId: string,
    filters: {
      currency?: CurrencyCode;
      type?: string;
      status?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ): Promise<WalletTransaction[]> {
    const query = this.dataSource
      .getRepository(WalletTransaction)
      .createQueryBuilder('transaction')
      .where('transaction.wallet_id = :walletId', { walletId });

    if (filters.currency) {
      query.andWhere('transaction.currency = :currency', {
        currency: filters.currency,
      });
    }

    if (filters.type) {
      query.andWhere('transaction.type = :type', { type: filters.type });
    }

    if (filters.status) {
      query.andWhere('transaction.status = :status', {
        status: filters.status,
      });
    }

    if (filters.fromDate) {
      query.andWhere('transaction.created_at >= :fromDate', {
        fromDate: filters.fromDate,
      });
    }

    if (filters.toDate) {
      query.andWhere('transaction.created_at <= :toDate', {
        toDate: filters.toDate,
      });
    }

    return query.orderBy('transaction.created_at', 'DESC').getMany();
  }

  /**
   * Fetches (creating if needed) a balance row with a pessimistic write lock.
   * MUST be called with the EntityManager of an active transaction, never the
   * default repository, or the lock has no effect.
   */
  async getOrCreateBalanceLocked(
    manager: EntityManager,
    walletId: string,
    currency: CurrencyCode,
  ): Promise<WalletBalance> {
    const existing = await manager.findOne(WalletBalance, {
      where: { walletId, currency },
      lock: { mode: 'pessimistic_write' },
    });

    if (existing) {
      return existing;
    }

    try {
      const created = manager.create(WalletBalance, {
        walletId,
        currency,
        balance: '0.00',
        heldBalance: '0.00',
      });

      return await manager.save(created);
    } catch {
      // Unique index (walletId, currency) tripped: another concurrent
      // transaction created the row first. Re-fetch and lock it properly.
      const raceWinner = await manager.findOne(WalletBalance, {
        where: { walletId, currency },
        lock: { mode: 'pessimistic_write' },
      });

      if (!raceWinner) {
        throw new ConflictException('Failed to provision wallet balance');
      }

      return raceWinner;
    }
  }
}
