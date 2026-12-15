import Decimal from 'decimal.js';

export class MoneyUtil {
  static add(a: string, b: string): string {
    return new Decimal(a).plus(b).toFixed(2);
  }

  static subtract(a: string, b: string): string {
    return new Decimal(a).minus(b).toFixed(2);
  }

  static percentageOf(amount: string, percent: number): string {
    return new Decimal(amount).times(percent).dividedBy(100).toFixed(2);
  }

  static isGreaterThanOrEqual(a: string, b: string): boolean {
    return new Decimal(a).greaterThanOrEqualTo(b);
  }

  static isGreaterThan(a: string, b: string): boolean {
    return new Decimal(a).greaterThan(b);
  }

  static equals(a: string, b: string): boolean {
    return new Decimal(a).equals(b);
  }

  static isPositive(a: string): boolean {
    return new Decimal(a).greaterThan(0);
  }
}
