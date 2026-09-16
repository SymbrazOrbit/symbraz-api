import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { VerificationCodeProvider } from './providers/verification-code.provider';
import { VerificationType } from './enums/verification-type.enum';
import { UserService } from '../user/user.service';
import {
  EMAIL_SENDER,
  type IEmailSender,
} from './interfaces/email-sender.interface';
import { SMS_SENDER, type ISmsSender } from './interfaces/sms-sender.interface';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class VerificationService {
  private readonly exposeCodeInResponse: boolean;

  constructor(
    private readonly codeProvider: VerificationCodeProvider,
    private readonly userService: UserService,
    private readonly configService: ConfigService,
    @Inject(EMAIL_SENDER) private readonly emailSender: IEmailSender,
    @Inject(SMS_SENDER) private readonly smsSender: ISmsSender,
  ) {
    this.exposeCodeInResponse =
      this.configService.get<string>('smtp.exposeVerificationCode') === 'true';
  }

  async requestEmailVerification(userId: string): Promise<{ code?: string }> {
    const user = await this.userService.getById(userId);

    if (user.emailVerifiedAt) {
      throw new ConflictException('Email is already verified.');
    }

    const code = await this.codeProvider.generate(
      userId,
      VerificationType.EMAIL,
    );

    await this.emailSender.send(
      user.email,
      'Verify your email',
      `Your Symbraz Connect verification code is ${code}. It expires in 10 minutes.`,
    );

    return this.exposeCodeInResponse ? { code } : {};
  }

  async confirmEmailVerification(
    userId: string,
    code: string,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const user = await this.userService.getById(userId);

      if (user.emailVerifiedAt) {
        throw new ConflictException('Email is already verified.');
      }

      await this.codeProvider.verify(userId, VerificationType.EMAIL, code);
      await this.userService.markEmailVerified(userId);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Verification failed',
      };
    }
  }

  async requestPhoneVerification(userId: string): Promise<{ code?: string }> {
    const user = await this.userService.getById(userId);

    if (!user.phone) {
      throw new ConflictException('No phone number on file to verify.');
    }

    if (user.phoneVerifiedAt) {
      throw new ConflictException('Phone number is already verified.');
    }

    const code = await this.codeProvider.generate(
      userId,
      VerificationType.PHONE,
    );

    await this.smsSender.send(
      user.phone,
      `Your Symbraz Connect verification code is ${code}. It expires in 10 minutes.`,
    );

    return this.exposeCodeInResponse ? { code } : {};
  }

  async confirmPhoneVerification(
    userId: string,
    code: string,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const user = await this.userService.getById(userId);

      if (user.phoneVerifiedAt) {
        throw new ConflictException('Phone number is already verified.');
      }

      await this.codeProvider.verify(userId, VerificationType.PHONE, code);
      await this.userService.markPhoneVerified(userId);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Verification failed',
      };
    }
  }
}
