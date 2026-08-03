export enum DisputeResolution {
  RELEASE_TO_PAYEE = 'release_to_payee',
  REFUND_TO_PAYER = 'refund_to_payer',
}
// Partial/split resolution not supported yet, WalletService has no partial-escrow-release method.
