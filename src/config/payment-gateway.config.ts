import { registerAs } from '@nestjs/config';

export default registerAs('paymentGateway', () => {
  const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY || '';

  if (
    process.env.NODE_ENV === 'production' &&
    !paystackSecretKey.startsWith('sk_')
  ) {
    throw new Error('PAYSTACK_SECRET_KEY must start with sk_ in production');
  }

  return {
    paystackSecretKey,
    paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY || '',
    paystackBaseUrl: process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co',
    paystackCallbackUrl:
      process.env.PAYSTACK_CALLBACK_URL ||
      'http://localhost:3000/learner/wallet/deposit/callback',
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    allowManualPaymentConfirmation:
      process.env.ALLOW_MANUAL_PAYMENT_CONFIRMATION === 'true',
  };
});
