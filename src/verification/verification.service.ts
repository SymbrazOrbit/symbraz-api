import { Inject, Injectable } from '@nestjs/common';
import { VerificationCodeProvider } from './providers/verification-code.provider';
import { VerificationType } from './enums/verification-type.enum';
import { UserService } from '../user/user.service';
import { EMAIL_SENDER, type IEmailSender } from './interfaces/email-sender.interface';
import { SMS_SENDER, type ISmsSender } from './interfaces/sms-sender.interface';

@Injectable()
export class VerificationService {
  constructor(
    private readonly codeProvider: VerificationCodeProvider,
    private readonly userService: UserService,
    @Inject(EMAIL_SENDER) private readonly emailSender: IEmailSender,
    @Inject(SMS_SENDER) private readonly smsSender: ISmsSender,
  ) {}

  async requestEmailVerification(userId: string): Promise<void> {
    const user = await this.userService.getById(userId);
    const code = await this.codeProvider.generate(userId, VerificationType.EMAIL);

    await this.emailSender.send(
      user.email,
      'Verify your email',
      `Your Symbraz Connect verification code is ${code}. It expires in 10 minutes.`,
    );
  }

  async confirmEmailVerification(userId: string, code: string): Promise<void> {
    await this.codeProvider.verify(userId, VerificationType.EMAIL, code);
    await this.userService.markEmailVerified(userId);
  }

  async requestPhoneVerification(userId: string): Promise<void> {
    const user = await this.userService.getById(userId);
    const code = await this.codeProvider.generate(userId, VerificationType.PHONE);

    await this.smsSender.send(
      user.phone,
      `Your Symbraz Connect verification code is ${code}. It expires in 10 minutes.`,
    );
  }

  async confirmPhoneVerification(userId: string, code: string): Promise<void> {
    await this.codeProvider.verify(userId, VerificationType.PHONE, code);
    await this.userService.markPhoneVerified(userId);
  }
}