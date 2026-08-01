import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Wallet } from './wallet.entity';
import { CurrencyCode } from '../enums/currency-code.enum';

@Entity('wallet_balances')
@Index(['walletId', 'currency'], { unique: true })
export class WalletBalance extends BaseEntity {
  @Column({ name: 'wallet_id' })
  walletId: string;

  @ManyToOne(() => Wallet, (wallet) => wallet.balances, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet;

  @Column({ type: 'enum', enum: CurrencyCode })
  currency: CurrencyCode;

  @Column({ type: 'numeric', precision: 18, scale: 2, default: 0 })
  balance: string;

  @Column({
    name: 'held_balance',
    type: 'numeric',
    precision: 18,
    scale: 2,
    default: 0,
  })
  heldBalance: string;
}
