import { CurrencyCode } from '../../wallet/enums/currency-code.enum';

export interface IPricing {
  currency: CurrencyCode;
  hourlyRate?: string;
  fixedPackageRate?: string;
  groupRate?: string;
  consultingRate?: string;
}
