import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import africastalking, {
  type AfricasTalkingClient,
  type SmsSendParams,
} from 'africastalking';
import { ISmsSender } from '../interfaces/sms-sender.interface';

@Injectable()
export class AfricasTalkingSmsSender implements ISmsSender, OnModuleInit {
  private readonly logger = new Logger(AfricasTalkingSmsSender.name);
  private sms!: AfricasTalkingClient['SMS'];

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    const apiKey =
      this.configService.get<string>('africastalking.apiKey') ?? '';
    const username =
      this.configService.get<string>('africastalking.username') ?? '';

    if (!apiKey || !username) {
      this.logger.warn(
        "Africa's Talking configuration is incomplete. SMS sending will fail until all AT_* env vars are set.",
      );
    }

    const client = africastalking({
      apiKey,
      username,
    });

    this.sms = client.SMS;
    this.logger.log(
      "Africa's Talking SMS client initialized (sandbox when AT_USERNAME is 'sandbox')",
    );
  }

  async send(to: string, body: string): Promise<void> {
    const senderId =
      this.configService.get<string>('africastalking.senderId') || undefined;

    const params: SmsSendParams = {
      to,
      message: body,
      from: senderId,
    };

    try {
      await this.sms.send(params);
      this.logger.log(`SMS sent successfully to ${to}`);
    } catch (error) {
      this.logger.error(`Failed to send SMS to ${to}`, error);
      throw error;
    }
  }
}
