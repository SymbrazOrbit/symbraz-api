import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GatewayProvider } from '../enums/gateway-provider.enum';
import { CurrencyCode } from '../enums/currency-code.enum';
import { PaystackPaymentDetails } from '../interfaces/paystack.interface';

export interface GatewayWebhookEvent {
  kind: 'deposit' | 'withdrawal';
  succeeded: boolean;
  gatewayReference: string;
  payment?: PaystackPaymentDetails;
}

const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

/**
 * Verifies that an inbound gateway webhook really came from the gateway
 * (HMAC signature over the raw body with our configured secret) and
 * normalises the gateway-specific event payload into a
 * {@link GatewayWebhookEvent} that the wallet ledger can apply.
 */
@Injectable()
export class GatewayWebhookProvider {
  constructor(private readonly configService: ConfigService) {}

  /**
   * Verifies the gateway signature, then parses the event. Returns
   * undefined for well-formed but unhandled events (e.g. an invoice
   * created notification) so callers can acknowledge them without acting.
   */
  verifyAndParse(
    gateway: GatewayProvider,
    signature: string | undefined,
    rawBody: Buffer,
  ): GatewayWebhookEvent | undefined {
    if (gateway === GatewayProvider.PAYSTACK) {
      this.verifyPaystackSignature(rawBody, signature);
      return this.parsePaystackEvent(rawBody);
    }

    this.verifyStripeSignature(rawBody, signature);
    return this.parseStripeEvent(rawBody);
  }

  /**
   * Generates the reference stored on a PENDING transaction at initiation
   * time and echoed to the gateway. The gateway webhook carries the same
   * reference back, which is what lets us map an event to the transaction.
   */
  generateGatewayReference(gateway: GatewayProvider): string {
    return `${gateway}_${randomUUID()}`;
  }

  private verifyPaystackSignature(
    rawBody: Buffer,
    signature: string | undefined,
  ): void {
    if (!signature) {
      throw new UnauthorizedException('Missing Paystack signature header');
    }

    const expected = createHmac('sha512', this.paystackSecretKey)
      .update(rawBody)
      .digest('hex');

    if (!this.safeEqual(expected, signature)) {
      throw new UnauthorizedException('Invalid Paystack signature');
    }
  }

  private verifyStripeSignature(
    rawBody: Buffer,
    signature: string | undefined,
  ): void {
    if (!signature) {
      throw new UnauthorizedException('Missing Stripe signature header');
    }

    const parts = this.parseStripeSignature(signature);
    const timestamp = parts['t'];
    const v1 = parts['v1'];

    if (!timestamp || !v1) {
      throw new UnauthorizedException('Malformed Stripe signature header');
    }

    const timestampSeconds = Number(timestamp);
    if (!Number.isFinite(timestampSeconds)) {
      throw new UnauthorizedException('Malformed Stripe signature header');
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (
      Math.abs(nowSeconds - timestampSeconds) >
      STRIPE_SIGNATURE_TOLERANCE_SECONDS
    ) {
      throw new UnauthorizedException('Stripe signature timestamp expired');
    }

    const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
    const expected = createHmac('sha256', this.stripeWebhookSecret)
      .update(signedPayload)
      .digest('hex');

    if (!this.safeEqual(expected, v1)) {
      throw new UnauthorizedException('Invalid Stripe signature');
    }
  }

  private parseStripeSignature(signature: string): Record<string, string> {
    return signature.split(',').reduce<Record<string, string>>((acc, part) => {
      const separatorIndex = part.indexOf('=');
      if (separatorIndex <= 0) return acc;

      const key = part.slice(0, separatorIndex);
      const value = part.slice(separatorIndex + 1);
      if (!value) return acc;

      return { ...acc, [key]: value };
    }, {});
  }

  private parsePaystackEvent(rawBody: Buffer): GatewayWebhookEvent | undefined {
    const root = this.parseJsonBody(rawBody);
    const eventType = this.readString(root, 'event');
    const data = this.readObject(root, 'data');

    if (!eventType || !data) {
      throw new BadRequestException('Malformed Paystack webhook payload');
    }

    const reference = this.readString(data, 'reference');
    if (!reference) {
      throw new BadRequestException('Malformed Paystack webhook payload');
    }

    switch (eventType) {
      case 'charge.success': {
        const amountMinorUnits = this.readMinorUnits(data, 'amount');
        const currency = this.readCurrency(data, 'currency');

        if (!amountMinorUnits || !currency) {
          throw new BadRequestException(
            'Malformed Paystack webhook payment details',
          );
        }

        return {
          kind: 'deposit',
          succeeded: true,
          gatewayReference: reference,
          payment: { amountMinorUnits, currency },
        };
      }
      case 'charge.failed':
        return {
          kind: 'deposit',
          succeeded: false,
          gatewayReference: reference,
        };
      case 'transfer.success':
        return {
          kind: 'withdrawal',
          succeeded: true,
          gatewayReference: reference,
        };
      case 'transfer.failed':
        return {
          kind: 'withdrawal',
          succeeded: false,
          gatewayReference: reference,
        };
      default:
        return undefined;
    }
  }

  private parseStripeEvent(rawBody: Buffer): GatewayWebhookEvent | undefined {
    const root = this.parseJsonBody(rawBody);
    const eventType = this.readString(root, 'type');
    const data = this.readObject(root, 'data');
    const object = data ? this.readObject(data, 'object') : undefined;

    if (!eventType || !data || !object) {
      throw new BadRequestException('Malformed Stripe webhook payload');
    }

    const reference =
      this.readString(object, 'payment_intent') ??
      this.readString(object, 'id');

    if (!reference) {
      throw new BadRequestException('Malformed Stripe webhook payload');
    }

    switch (eventType) {
      case 'checkout.session.completed':
      case 'payment_intent.succeeded':
        return {
          kind: 'deposit',
          succeeded: true,
          gatewayReference: reference,
        };
      case 'payment_intent.payment_failed':
        return {
          kind: 'deposit',
          succeeded: false,
          gatewayReference: reference,
        };
      case 'payout.paid':
        return {
          kind: 'withdrawal',
          succeeded: true,
          gatewayReference: reference,
        };
      case 'payout.failed':
        return {
          kind: 'withdrawal',
          succeeded: false,
          gatewayReference: reference,
        };
      default:
        return undefined;
    }
  }

  private parseJsonBody(rawBody: Buffer): Record<string, unknown> {
    try {
      const parsed: unknown = JSON.parse(rawBody.toString('utf8'));
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // fall through to the shared malformed-payload error below
    }

    throw new BadRequestException('Invalid webhook payload JSON');
  }

  private readString(
    object: Record<string, unknown>,
    key: string,
  ): string | undefined {
    const value = object[key];
    return typeof value === 'string' ? value : undefined;
  }

  private readObject(
    object: Record<string, unknown>,
    key: string,
  ): Record<string, unknown> | undefined {
    const value = object[key];
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  }

  private readMinorUnits(
    object: Record<string, unknown>,
    key: string,
  ): string | undefined {
    const value = object[key];

    if (typeof value === 'string' && /^\d+$/.test(value)) {
      return value;
    }

    if (
      typeof value === 'number' &&
      Number.isSafeInteger(value) &&
      value >= 0
    ) {
      return value.toString();
    }

    return undefined;
  }

  private readCurrency(
    object: Record<string, unknown>,
    key: string,
  ): CurrencyCode | undefined {
    const value = object[key];

    if (typeof value !== 'string') {
      return undefined;
    }

    return Object.values(CurrencyCode).find(
      (currency) => String(currency) === value,
    );
  }

  private safeEqual(computed: string, provided: string): boolean {
    const computedBuffer = Buffer.from(computed);
    const providedBuffer = Buffer.from(provided);

    if (computedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return timingSafeEqual(computedBuffer, providedBuffer);
  }

  private get paystackSecretKey(): string {
    return (
      this.configService.get<string>('paymentGateway.paystackSecretKey') ?? ''
    );
  }

  private get stripeWebhookSecret(): string {
    return (
      this.configService.get<string>('paymentGateway.stripeWebhookSecret') ?? ''
    );
  }
}
