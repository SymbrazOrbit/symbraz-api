import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { CurrencyCode } from '../enums/currency-code.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import { TransactionStatus } from '../enums/transaction-status.enum';
import { PaymentMethod } from '../enums/payment-method.enum';
import { GatewayProvider } from '../enums/gateway-provider.enum';
import { Wallet } from './wallet.entity';

@Entity('wallet_transactions')
@Index(['walletId', 'createdAt'])
export class WalletTransaction extends BaseEntity {
  @Column({ name: 'wallet_id' })
  walletId: string;

  @ManyToOne(() => Wallet, (wallet) => wallet.transactions, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet;

  @Column({ type: 'enum', enum: TransactionType })
  type: TransactionType;

  @Column({ type: 'enum', enum: CurrencyCode })
  currency: CurrencyCode;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  amount: string;

  @Column({ name: 'balance_after', type: 'numeric', precision: 18, scale: 2 })
  balanceAfter: string;

  @Column({
    type: 'enum',
    enum: TransactionStatus,
    default: TransactionStatus.PENDING,
  })
  status: TransactionStatus;

  @Column({
    type: 'enum',
    enum: PaymentMethod,
    name: 'payment_method',
    default: PaymentMethod.INTERNAL,
  })
  paymentMethod: PaymentMethod;

  @Column({
    type: 'enum',
    enum: GatewayProvider,
    name: 'gateway_provider',
    nullable: true,
  })
  gatewayProvider: GatewayProvider;

  @Column({ name: 'gateway_reference', nullable: true })
  gatewayReference: string;

  @Column({ name: 'counterparty_wallet_id', nullable: true })
  counterpartyWalletId: string;

  @Column({ name: 'escrow_hold_id', nullable: true })
  escrowHoldId: string;

  @Column({ type: 'text', nullable: true })
  description: string;
}
