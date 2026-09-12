import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VerificationCode } from './entities/verification-code.entity';
import { VerificationService } from './verification.service';
import { VerificationController } from './verification.controller';
import { VerificationCodeProvider } from './providers/verification-code.provider';
import { ConsoleEmailSender } from './providers/console-email-sender.provider';
import { ConsoleSmsSender } from './providers/console-sms-sender.provider';
import { NodemailerEmailSender } from './providers/nodemailer-email-sender.provider';
import { EMAIL_SENDER } from './interfaces/email-sender.interface';
import { SMS_SENDER } from './interfaces/sms-sender.interface';
import { UserModule } from '../user/user.module';
import vonageConfig from 'src/config/vonage.config';
import smtpConfig from 'src/config/smtp.config';
import { VonageSmsSender } from './providers/vonage-sms-sender.provider';

@Module({
  imports: [
    TypeOrmModule.forFeature([VerificationCode]),
    ConfigModule.forFeature(vonageConfig),
    ConfigModule.forFeature(smtpConfig),
    UserModule,
  ],
  controllers: [VerificationController],
  providers: [
    VerificationService,
    VerificationCodeProvider,
    {
      provide: EMAIL_SENDER,
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('smtp.host');
        if (host) {
          return new NodemailerEmailSender(config);
        }
        return new ConsoleEmailSender();
      },
      inject: [ConfigService],
    },
    {
      provide: SMS_SENDER,
      useFactory: (config: ConfigService) => {
        const apiKey = config.get<string>('vonage.apiKey');
        return apiKey ? new VonageSmsSender(config) : new ConsoleSmsSender();
      },
      inject: [ConfigService],
    },
  ],
  exports: [VerificationService],
})
export class VerificationModule {}
