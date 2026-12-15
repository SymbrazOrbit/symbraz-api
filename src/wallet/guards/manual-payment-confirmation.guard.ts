import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ManualPaymentConfirmationGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(_context: ExecutionContext): boolean {
    const enabled = this.configService.get<boolean>(
      'paymentGateway.allowManualPaymentConfirmation',
    );

    if (!enabled) {
      throw new NotFoundException();
    }

    return true;
  }
}