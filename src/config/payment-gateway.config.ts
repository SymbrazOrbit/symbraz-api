import { registerAs } from '@nestjs/config';

export default registerAs('paymentGateway', () => ({
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
}));
