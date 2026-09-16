import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { IEmailSender } from '../interfaces/email-sender.interface';

@Injectable()
export class NodemailerEmailSender implements IEmailSender, OnModuleInit {
  private readonly logger = new Logger(NodemailerEmailSender.name);
  private transporter!: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const host = this.configService.get<string>('smtp.host') ?? '';
    const port = this.configService.get<number>('smtp.port') ?? 587;
    const secure = this.configService.get<boolean>('smtp.secure') ?? false;
    const user = this.configService.get<string>('smtp.user') ?? '';
    const password = this.configService.get<string>('smtp.password') ?? '';

    if (!host || !user || !password) {
      this.logger.warn(
        'SMTP configuration is incomplete. Email sending will fail until all SMTP_* env vars are set (e.g. Mailtrap credentials).',
      );
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass: password,
      },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });

    // Don't block app startup on this - verify in the background.
    this.transporter
      .verify()
      .then(() => this.logger.log('SMTP connection verified successfully'))
      .catch((error) =>
        this.logger.error('SMTP connection verification failed', error),
      );
  }

  async send(to: string, subject: string, body: string): Promise<void> {
    const fromAddress =
      this.configService.get<string>('smtp.fromAddress') || undefined;

    try {
      await this.transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        text: body,
      });
      this.logger.log(`Email sent successfully to ${to}`);
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}`, error);
      throw error;
    }
  }
}
