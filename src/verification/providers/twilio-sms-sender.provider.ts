import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio from 'twilio';
import { ISmsSender } from '../interfaces/sms-sender.interface';

@Injectable()
export class TwilioSmsSender implements ISmsSender, OnModuleInit {
  private readonly logger = new Logger(TwilioSmsSender.name);
  private client!: twilio.Twilio;
  private fromNumber = '';

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    const accountSid = this.configService.get<string>('twilio.accountSid');
    const authToken = this.configService.get<string>('twilio.authToken');
    this.fromNumber = this.configService.get<string>('twilio.fromNumber') ?? '';

    if (!accountSid || !authToken || !this.fromNumber) {
      this.logger.warn(
        'Twilio configuration is incomplete. SMS sending will fail until all TWILIO_* env vars are set.',
      );
    }

    this.client = twilio(accountSid, authToken);
    this.logger.log('Twilio SMS client initialized');
  }

  async send(to: string, body: string): Promise<void> {
    try {
      await this.client.messages.create({
        body,
        from: this.fromNumber,
        to,
      });
      this.logger.log(`SMS sent successfully to ${to}`);
    } catch (error) {
      this.logger.error(`Failed to send SMS to ${to}`, error);
      throw error;
    }
  }
}
