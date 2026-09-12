import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ISmsSender } from '../interfaces/sms-sender.interface';

@Injectable()
export class VonageSmsSender implements ISmsSender {
  private readonly logger = new Logger(VonageSmsSender.name);

  constructor(private readonly configService: ConfigService) {}

  async send(to: string, body: string): Promise<void> {
    const apiKey = this.configService.get<string>('vonage.apiKey') ?? '';
    const apiSecret = this.configService.get<string>('vonage.apiSecret') ?? '';
    const from = this.configService.get<string>('vonage.from') ?? 'Symbraz';

    const params = new URLSearchParams({
      api_key: apiKey,
      api_secret: apiSecret,
      to,
      from,
      text: body,
    });

    const response = await fetch('https://rest.nexmo.com/sms/json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    const data = (await response.json()) as {
      messages?: { status: string; 'error-text'?: string }[];
    };

    const result = data.messages?.[0];

    if (!result || result.status !== '0') {
      const reason = result?.['error-text'] ?? 'unknown error';
      this.logger.error(`Failed to send SMS to ${to}: ${reason}`);
      throw new Error(`Vonage SMS send failed: ${reason}`);
    }

    this.logger.log(`SMS sent successfully to ${to}`);
  }
}