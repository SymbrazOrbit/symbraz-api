import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VerificationService } from './verification.service';
import { VerificationCodeProvider } from './providers/verification-code.provider';
import { UserService } from '../user/user.service';
import { EMAIL_SENDER } from './interfaces/email-sender.interface';
import { SMS_SENDER } from './interfaces/sms-sender.interface';
import { VerificationType } from './enums/verification-type.enum';

describe('VerificationService', () => {
  let service: VerificationService;
  let originalNodeEnv: string | undefined;

  const codeProvider = {
    generate:
      jest.fn<(userId: string, type: VerificationType) => Promise<string>>(),
    verify:
      jest.fn<
        (userId: string, type: VerificationType, code: string) => Promise<void>
      >(),
  };
  const userService = {
    getById: jest.fn<(id: string) => Promise<Record<string, unknown>>>(),
    markEmailVerified: jest.fn<(id: string) => Promise<unknown>>(),
    markPhoneVerified: jest.fn<(id: string) => Promise<unknown>>(),
  };
  const emailSender = {
    send: jest.fn<
      (to: string, subject: string, body: string) => Promise<void>
    >(),
  };
  const smsSender = {
    send: jest.fn<(to: string, body: string) => Promise<void>>(),
  };
  const configService = {
    get: jest.fn<(key: string) => string | boolean | undefined>(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';

    codeProvider.generate.mockResolvedValue('123456');
    codeProvider.verify.mockResolvedValue(undefined);
    userService.getById.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
      phone: '+1234567890',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    });
    configService.get.mockImplementation((key: string) => {
      if (key === 'smtp.exposeVerificationCode') {
        return 'true';
      }
      if (key === 'app.nodeEnv' || key === 'NODE_ENV') {
        return 'test';
      }
      return undefined;
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationService,
        { provide: VerificationCodeProvider, useValue: codeProvider },
        { provide: UserService, useValue: userService },
        { provide: ConfigService, useValue: configService },
        { provide: EMAIL_SENDER, useValue: emailSender },
        { provide: SMS_SENDER, useValue: smsSender },
      ],
    }).compile();

    service = module.get(VerificationService);
  });

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  describe('request verification', () => {
    it('returns the sent/channel envelope and includes the code outside production when enabled', async () => {
      await expect(service.requestEmailVerification('user-1')).resolves.toEqual(
        { sent: true, channel: 'email', code: '123456' },
      );
      expect(codeProvider.generate).toHaveBeenCalledWith(
        'user-1',
        VerificationType.EMAIL,
      );
      expect(emailSender.send).toHaveBeenCalledWith(
        'user@example.com',
        'Verify your email',
        expect.stringContaining('123456'),
      );
    });

    it('omits the code when EXPOSE_VERIFICATION_CODE is disabled', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'smtp.exposeVerificationCode') {
          return 'false';
        }
        return undefined;
      });

      await expect(service.requestPhoneVerification('user-1')).resolves.toEqual(
        { sent: true, channel: 'phone' },
      );
      expect(smsSender.send).toHaveBeenCalledWith(
        '+1234567890',
        expect.stringContaining('123456'),
      );
    });

    it('never exposes the code in production even when the flag is enabled', async () => {
      process.env.NODE_ENV = 'production';
      configService.get.mockImplementation((key: string) => {
        if (key === 'smtp.exposeVerificationCode') {
          return 'true';
        }
        return undefined;
      });

      await expect(service.requestEmailVerification('user-1')).resolves.toEqual(
        { sent: true, channel: 'email' },
      );
    });

    it('forces production mode when app.nodeEnv reports production', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'smtp.exposeVerificationCode') {
          return 'true';
        }
        if (key === 'app.nodeEnv') {
          return 'production';
        }
        return undefined;
      });

      await expect(service.requestPhoneVerification('user-1')).resolves.toEqual(
        { sent: true, channel: 'phone' },
      );
    });

    it('rejects requesting an email code when email is already verified', async () => {
      userService.getById.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        emailVerifiedAt: new Date(),
      });

      await expect(service.requestEmailVerification('user-1')).rejects.toThrow(
        ConflictException,
      );
      expect(codeProvider.generate).not.toHaveBeenCalled();
    });
  });

  describe('confirm verification', () => {
    it('confirms email and returns verified true', async () => {
      await expect(
        service.confirmEmailVerification('user-1', '123456'),
      ).resolves.toEqual({ verified: true });

      expect(codeProvider.verify).toHaveBeenCalledWith(
        'user-1',
        VerificationType.EMAIL,
        '123456',
      );
      expect(userService.markEmailVerified).toHaveBeenCalledWith('user-1');
    });

    it('confirms phone and returns verified true', async () => {
      await expect(
        service.confirmPhoneVerification('user-1', '123456'),
      ).resolves.toEqual({ verified: true });

      expect(codeProvider.verify).toHaveBeenCalledWith(
        'user-1',
        VerificationType.PHONE,
        '123456',
      );
      expect(userService.markPhoneVerified).toHaveBeenCalledWith('user-1');
    });

    it('propagates bad-code errors instead of returning success false', async () => {
      codeProvider.verify.mockRejectedValue(
        new BadRequestException('Invalid verification code'),
      );

      await expect(
        service.confirmEmailVerification('user-1', '000000'),
      ).rejects.toThrow(BadRequestException);
      expect(userService.markEmailVerified).not.toHaveBeenCalled();
    });

    it('propagates expired-code errors', async () => {
      codeProvider.verify.mockRejectedValue(
        new BadRequestException('Verification code has expired'),
      );

      await expect(
        service.confirmPhoneVerification('user-1', '123456'),
      ).rejects.toThrow(BadRequestException);
      expect(userService.markPhoneVerified).not.toHaveBeenCalled();
    });

    it('rejects confirming an already verified email with a conflict', async () => {
      userService.getById.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        emailVerifiedAt: new Date(),
      });

      await expect(
        service.confirmEmailVerification('user-1', '123456'),
      ).rejects.toThrow(ConflictException);
      expect(codeProvider.verify).not.toHaveBeenCalled();
    });

    it('rejects confirming an already verified phone with a conflict', async () => {
      userService.getById.mockResolvedValue({
        id: 'user-1',
        phone: '+1234567890',
        phoneVerifiedAt: new Date(),
      });

      await expect(
        service.confirmPhoneVerification('user-1', '123456'),
      ).rejects.toThrow(ConflictException);
      expect(codeProvider.verify).not.toHaveBeenCalled();
    });
  });
});
