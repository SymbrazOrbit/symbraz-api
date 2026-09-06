import { Injectable, Logger } from '@nestjs/common';
import { IEmailSender } from '../interfaces/email-sender.interface';

@Injectable()
export class ConsoleEmailSender implements IEmailSender {
  private readonly logger = new Logger(ConsoleEmailSender.name);

  async send(to: string, subject: string, body: string): Promise<void> {
    this.logger.log(`[DEV EMAIL] to=${to} subject="${subject}" body="${body}"`);
  }
}