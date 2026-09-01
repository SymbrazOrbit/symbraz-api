import { Injectable, Logger } from '@nestjs/common';
import { ISmsSender } from '../interfaces/sms-sender.interface';

@Injectable()
export class ConsoleSmsSender implements ISmsSender {
  private readonly logger = new Logger(ConsoleSmsSender.name);

  async send(to: string, body: string): Promise<void> {
    this.logger.log(`[DEV SMS] to=${to} body="${body}"`);
  }
}