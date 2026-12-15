import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { GatewayWebhookProvider } from './gateway-webhook.provider';
import { GatewayProvider } from '../enums/gateway-provider.enum';

const PAYSTACK_SECRET = 'pk_test_secret';
const STRIPE_SECRET = 'whsec_test_secret';

describe('GatewayWebhookProvider', () => {
  let provider: GatewayWebhookProvider;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GatewayWebhookProvider,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'paymentGateway.paystackSecretKey') {
                return PAYSTACK_SECRET;
              }
              if (key === 'paymentGateway.stripeWebhookSecret') {
                return STRIPE_SECRET;
              }
              return undefined;
            }),
          },
        },
      ],
    }).compile();

    provider = module.get(GatewayWebhookProvider);
  });

  describe('paystack', () => {
    const body = Buffer.from(
      JSON.stringify({
        event: 'charge.success',
        data: {
          reference: 'paystack_abc123',
          amount: 500000,
          currency: 'NGN',
        },
      }),
    );

    function signPaystack(raw: Buffer): string {
      return createHmac('sha512', PAYSTACK_SECRET).update(raw).digest('hex');
    }

    it('verifies a valid signature and parses a successful charge event', () => {
      const event = provider.verifyAndParse(
        GatewayProvider.PAYSTACK,
        signPaystack(body),
        body,
      );

      expect(event).toEqual({
        kind: 'deposit',
        succeeded: true,
        gatewayReference: 'paystack_abc123',
        payment: { amountMinorUnits: '500000', currency: 'NGN' },
      });
    });

    it('rejects a missing signature header', () => {
      expect(() =>
        provider.verifyAndParse(GatewayProvider.PAYSTACK, undefined, body),
      ).toThrow(UnauthorizedException);
    });

    it('rejects a signature computed over a different body', () => {
      const signature = signPaystack(Buffer.from('tampered body'));

      expect(() =>
        provider.verifyAndParse(GatewayProvider.PAYSTACK, signature, body),
      ).toThrow(UnauthorizedException);
    });

    it('maps transfer.failed to a failed withdrawal', () => {
      const transferBody = Buffer.from(
        JSON.stringify({
          event: 'transfer.failed',
          data: { reference: 'paystack_trf_1' },
        }),
      );

      const event = provider.verifyAndParse(
        GatewayProvider.PAYSTACK,
        signPaystack(transferBody),
        transferBody,
      );

      expect(event).toEqual({
        kind: 'withdrawal',
        succeeded: false,
        gatewayReference: 'paystack_trf_1',
      });
    });

    it('returns undefined for a signed but unhandled event type', () => {
      const otherBody = Buffer.from(
        JSON.stringify({
          event: 'transfer.reversed',
          data: { reference: 'paystack_trf_2' },
        }),
      );

      const event = provider.verifyAndParse(
        GatewayProvider.PAYSTACK,
        signPaystack(otherBody),
        otherBody,
      );

      expect(event).toBeUndefined();
    });
  });

  describe('stripe', () => {
    const body = Buffer.from(
      JSON.stringify({
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_123' } },
      }),
    );

    function signStripe(raw: Buffer, timestamp: number): string {
      const signedPayload = `${timestamp}.${raw.toString('utf8')}`;
      const signature = createHmac('sha256', STRIPE_SECRET)
        .update(signedPayload)
        .digest('hex');
      return `t=${timestamp},v1=${signature}`;
    }

    it('verifies a valid signature and parses a successful payment event', () => {
      const now = Math.floor(Date.now() / 1000);

      const event = provider.verifyAndParse(
        GatewayProvider.STRIPE,
        signStripe(body, now),
        body,
      );

      expect(event).toEqual({
        kind: 'deposit',
        succeeded: true,
        gatewayReference: 'pi_123',
      });
    });

    it('maps checkout.session.completed to the payment intent reference', () => {
      const sessionBody = Buffer.from(
        JSON.stringify({
          type: 'checkout.session.completed',
          data: { object: { id: 'cs_1', payment_intent: 'pi_456' } },
        }),
      );
      const now = Math.floor(Date.now() / 1000);

      const event = provider.verifyAndParse(
        GatewayProvider.STRIPE,
        signStripe(sessionBody, now),
        sessionBody,
      );

      expect(event).toEqual({
        kind: 'deposit',
        succeeded: true,
        gatewayReference: 'pi_456',
      });
    });

    it('rejects a missing signature header', () => {
      expect(() =>
        provider.verifyAndParse(GatewayProvider.STRIPE, undefined, body),
      ).toThrow(UnauthorizedException);
    });

    it('rejects a signature computed over a different body', () => {
      const now = Math.floor(Date.now() / 1000);
      const signature = signStripe(Buffer.from('tampered body'), now);

      expect(() =>
        provider.verifyAndParse(GatewayProvider.STRIPE, signature, body),
      ).toThrow(UnauthorizedException);
    });

    it('rejects a signature with an expired timestamp', () => {
      const expired = Math.floor(Date.now() / 1000) - 3600;

      expect(() =>
        provider.verifyAndParse(
          GatewayProvider.STRIPE,
          signStripe(body, expired),
          body,
        ),
      ).toThrow(UnauthorizedException);
    });
  });

  describe('payload validation', () => {
    it('rejects malformed JSON even with a valid signature', () => {
      const raw = Buffer.from('not-json');
      const signature = createHmac('sha512', PAYSTACK_SECRET)
        .update(raw)
        .digest('hex');

      expect(() =>
        provider.verifyAndParse(GatewayProvider.PAYSTACK, signature, raw),
      ).toThrow(BadRequestException);
    });

    it('rejects a signed event that is missing a reference', () => {
      const raw = Buffer.from(
        JSON.stringify({ event: 'charge.success', data: {} }),
      );
      const signature = createHmac('sha512', PAYSTACK_SECRET)
        .update(raw)
        .digest('hex');

      expect(() =>
        provider.verifyAndParse(GatewayProvider.PAYSTACK, signature, raw),
      ).toThrow(BadRequestException);
    });

    it('rejects a successful charge without payment details', () => {
      const raw = Buffer.from(
        JSON.stringify({
          event: 'charge.success',
          data: { reference: 'paystack_abc123' },
        }),
      );
      const signature = createHmac('sha512', PAYSTACK_SECRET)
        .update(raw)
        .digest('hex');

      expect(() =>
        provider.verifyAndParse(GatewayProvider.PAYSTACK, signature, raw),
      ).toThrow(BadRequestException);
    });
  });

  describe('generateGatewayReference', () => {
    it('prefixes the reference with the gateway name', () => {
      expect(
        provider.generateGatewayReference(GatewayProvider.PAYSTACK),
      ).toMatch(/^paystack_[0-9a-f-]{36}$/);
      expect(provider.generateGatewayReference(GatewayProvider.STRIPE)).toMatch(
        /^stripe_[0-9a-f-]{36}$/,
      );
    });
  });
});
