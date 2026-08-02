export interface ICancellationPolicy {
  freeCancellationHours: number;
  lateCancelFeePercent: number;
  noShowPenaltyPercent: number;
}
