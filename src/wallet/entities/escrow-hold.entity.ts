import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Wallet } from './wallet.entity';
import { CurrencyCode } from '../enums/currency-code.enum';
import { EscrowStatus } from '../enums/escrow-status.enum';
import { EscrowReleaseTrigger } from '../enums/escrow-release-trigger.enum';

@Entity('escrow_holds')
export class EscrowHold extends BaseEntity {
  @Column({ name: 'payer_wallet_id' })
  payerWalletId: string;

  @ManyToOne(() => Wallet, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'payer_wallet_id' })
  payerWallet: Wallet;

  @Column({ name: 'payee_wallet_id' })
  payeeWalletId: string;

  @ManyToOne(() => Wallet, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'payee_wallet_id' })
  payeeWallet: Wallet;

  @Column({ type: 'enum', enum: CurrencyCode })
  currency: CurrencyCode;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  amount: string;

  @Column({
    name: 'commission_amount',
    type: 'numeric',
    precision: 18,
    scale: 2,
    default: 0,
  })
  commissionAmount: string;

  @Column({
    type: 'enum',
    enum: EscrowStatus,
    default: EscrowStatus.HELD,
  })
  status: EscrowStatus;

  @Column({
    type: 'enum',
    enum: EscrowReleaseTrigger,
    name: 'release_trigger',
    nullable: true,
  })
  releaseTrigger: EscrowReleaseTrigger;

  @Column({ name: 'related_entity_type' })
  relatedEntityType: string;

  @Column({ name: 'related_entity_id' })
  relatedEntityId: string;

  @Column({ name: 'auto_release_at', type: 'timestamptz', nullable: true })
  autoReleaseAt: Date;

  @Column({ name: 'released_at', type: 'timestamptz', nullable: true })
  releasedAt: Date;

  @Column({ name: 'dispute_reason', type: 'text', nullable: true })
  disputeReason: string;
}
