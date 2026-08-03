import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  type RawBodyRequest,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { WalletService } from './wallet.service';
import { GatewayProvider } from './enums/gateway-provider.enum';
import { Public } from '../common/decorators/public.decorator';
import { WebhookAcknowledgedDto } from './dtos/webhook-acknowledged.dto';
import { ApiStandardResponse } from 'src/common/decorators/api-standard-response.decorator';

/**
 * Real payment-gateway webhook endpoints. Both are intentionally public
 * (the gateways call them without a user session) and are the ONLY trusted
 * way to confirm a deposit or settle a withdrawal in production. Each
 * endpoint verifies the gateway's HMAC signature over the exact raw request
 * body before the ledger is touched.
 */
@ApiTags('Wallet Webhooks')
@SkipThrottle()
@Controller('wallet/webhooks')
export class PaymentWebhookController {
  constructor(private readonly walletService: WalletService) {}

  @Public()
  @Post('paystack')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Paystack webhook (charge/transfer events)',
    description:
      'Verifies the x-paystack-signature HMAC-SHA512 over the raw request body, then applies charge.success/charge.failed (deposits) and transfer.success/transfer.failed (withdrawals).',
  })
  @ApiStandardResponse(WebhookAcknowledgedDto)
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid Paystack signature',
  })
  paystack(
    @Headers('x-paystack-signature') signature: string | undefined,
    @Req() req: RawBodyRequest<Request>,
  ) {
    return this.handle(GatewayProvider.PAYSTACK, signature, req.rawBody);
  }

  @Public()
  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Stripe webhook (checkout.session/payment_intent/payout events)',
    description:
      'Verifies the stripe-signature HMAC-SHA256 (with 5-minute timestamp tolerance) over the raw request body, then applies checkout.session.completed, payment_intent.succeeded/payment_failed (deposits) and payout.paid/payout.failed (withdrawals).',
  })
  @ApiStandardResponse(WebhookAcknowledgedDto)
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid Stripe signature',
  })
  stripe(
    @Headers('stripe-signature') signature: string | undefined,
    @Req() req: RawBodyRequest<Request>,
  ) {
    return this.handle(GatewayProvider.STRIPE, signature, req.rawBody);
  }

  private handle(
    gateway: GatewayProvider,
    signature: string | undefined,
    rawBody: Buffer | undefined,
  ) {
    if (!rawBody) {
      throw new BadRequestException('Raw request body is unavailable');
    }

    return this.walletService.handleGatewayWebhook(gateway, signature, rawBody);
  }
}
