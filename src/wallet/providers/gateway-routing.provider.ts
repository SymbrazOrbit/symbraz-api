import { Injectable, BadRequestException } from '@nestjs/common';
import { CurrencyCode } from '../enums/currency-code.enum';
import { GatewayProvider } from '../enums/gateway-provider.enum';

const PAYSTACK_CURRENCIES: CurrencyCode[] = [
  CurrencyCode.NGN,
  CurrencyCode.GHS,
  CurrencyCode.ZAR,
  CurrencyCode.KES,
];

@Injectable()
export class GatewayRoutingProvider {
  resolve(currency: CurrencyCode): GatewayProvider {
    if (PAYSTACK_CURRENCIES.includes(currency)) {
      return GatewayProvider.PAYSTACK;
    }

    // Everything else routes to Stripe. Verify against the live Stripe
    // account's supported settlement currencies before going to production,
    // this list is not a guarantee of what Stripe will actually accept.
    return GatewayProvider.STRIPE;
  }

  assertSupported(currency: CurrencyCode): void {
    // Every CurrencyCode currently routes somewhere, this exists as a single
    // choke point for the day a currency needs to be explicitly disabled.
    if (!Object.values(CurrencyCode).includes(currency)) {
      throw new BadRequestException(`Unsupported currency: ${currency}`);
    }
  }
}
