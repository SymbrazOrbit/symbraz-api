import { Injectable, BadRequestException } from '@nestjs/common';
import { CurrencyCode } from '../enums/currency-code.enum';
import { GatewayProvider } from '../enums/gateway-provider.enum';

@Injectable()
export class GatewayRoutingProvider {
  resolve(currency: CurrencyCode): GatewayProvider {
    this.assertSupported(currency);

    // Paystack test mode is the only deposit path in this release. Stripe
    // stays in the repo, but no currency routes to it until its own ticket.
    return GatewayProvider.PAYSTACK;
  }

  assertSupported(currency: CurrencyCode): void {
    // Every CurrencyCode currently routes somewhere, this exists as a single
    // choke point for the day a currency needs to be explicitly disabled.
    if (!Object.values(CurrencyCode).includes(currency)) {
      throw new BadRequestException(`Unsupported currency: ${currency}`);
    }
  }
}
