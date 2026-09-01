import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VerificationCode } from './entities/verification-code.entity';
import { VerificationService } from './verification.service';
import { VerificationController } from './verification.controller';
import { VerificationCodeProvider } from './providers/verification-code.provider';
import { ConsoleEmailSender } from './providers/console-email-sender.provider';
import { ConsoleSmsSender } from './providers/console-sms-sender.provider';
import { EMAIL_SENDER } from './interfaces/email-sender.interface';
import { SMS_SENDER } from './interfaces/sms-sender.interface';
import { UserModule } from '../user/user.module';

@Module({
  imports: [TypeOrmModule.forFeature([VerificationCode]), UserModule],
  controllers: [VerificationController],
  providers: [
    VerificationService,
    VerificationCodeProvider,
    { provide: EMAIL_SENDER, useClass: ConsoleEmailSender },
    { provide: SMS_SENDER, useClass: ConsoleSmsSender },
  ],
  exports: [VerificationService],
})
export class VerificationModule {}