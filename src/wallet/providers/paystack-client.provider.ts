import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaystackInitializeRequest,
  PaystackInitializeResponse,
  PaystackVerifyResponse,
} from '../interfaces/paystack.interface';
import { CurrencyCode } from '../enums/currency-code.enum';

const MINOR_UNIT_PATTERN = /^\d+$/;

@Injectable()
export class PaystackClientProvider {
  constructor(private readonly configService: ConfigService) {}

  async initializeTransaction(
    payload: PaystackInitializeRequest,
  ): Promise<PaystackInitializeResponse> {
    const response = await fetch(`${this.baseUrl}/transaction/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new BadGatewayException('Payment gateway unavailable');
    }

    const rawPayload: unknown = await response.json();
    const parsed = this.parseInitializeResponse(rawPayload);

    if (!parsed) {
      throw new BadGatewayException('Invalid payment gateway response');
    }

    return parsed;
  }

  async verifyTransaction(reference: string): Promise<PaystackVerifyResponse> {
    const response = await fetch(
      `${this.baseUrl}/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
        },
      },
    );

    if (!response.ok) {
      throw new BadGatewayException('Payment gateway unavailable');
    }

    const rawPayload: unknown = await response.json();
    const parsed = this.parseVerifyResponse(rawPayload);

    if (!parsed) {
      throw new BadGatewayException('Invalid payment gateway response');
    }

    return parsed;
  }

  private parseInitializeResponse(
    payload: unknown,
  ): PaystackInitializeResponse | undefined {
    if (!this.isRecord(payload)) {
      return undefined;
    }

    const status = this.readBoolean(payload, 'status');
    const message = this.readString(payload, 'message') ?? '';

    if (!status) {
      return { status: false, message };
    }

    const data = this.readObject(payload, 'data');
    if (!data) {
      return undefined;
    }

    const authorizationUrl = this.readString(data, 'authorization_url');
    const accessCode = this.readString(data, 'access_code');
    const reference = this.readString(data, 'reference');

    if (!authorizationUrl || !accessCode || !reference) {
      return undefined;
    }

    return {
      status: true,
      message,
      data: {
        authorization_url: authorizationUrl,
        access_code: accessCode,
        reference,
      },
    };
  }

  private parseVerifyResponse(
    payload: unknown,
  ): PaystackVerifyResponse | undefined {
    if (!this.isRecord(payload)) {
      return undefined;
    }

    const status = this.readBoolean(payload, 'status');
    const message = this.readString(payload, 'message') ?? '';

    if (!status) {
      return { status: false, message };
    }

    const data = this.readObject(payload, 'data');
    if (!data) {
      return undefined;
    }

    const gatewayStatus = this.readString(data, 'status');
    const reference = this.readString(data, 'reference');
    const amountMinorUnits = this.readMinorUnits(data, 'amount');
    const currency = this.readCurrency(data, 'currency');

    if (!gatewayStatus || !reference || !amountMinorUnits || !currency) {
      return undefined;
    }

    return {
      status: true,
      message,
      data: {
        status: gatewayStatus,
        reference,
        amountMinorUnits,
        currency,
      },
    };
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private readBoolean(object: Record<string, unknown>, key: string): boolean {
    return object[key] === true;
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
    return this.isRecord(value) ? value : undefined;
  }

  private readMinorUnits(
    object: Record<string, unknown>,
    key: string,
  ): string | undefined {
    const value = object[key];

    if (typeof value === 'string' && MINOR_UNIT_PATTERN.test(value)) {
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

  private get secretKey(): string {
    return (
      this.configService.get<string>('paymentGateway.paystackSecretKey') ?? ''
    );
  }

  private get baseUrl(): string {
    return (
      this.configService.get<string>('paymentGateway.paystackBaseUrl') ??
      'https://api.paystack.co'
    ).replace(/\/$/, '');
  }
}
