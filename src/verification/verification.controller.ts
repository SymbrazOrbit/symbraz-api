import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { VerificationService } from './verification.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { ConfirmVerificationDto } from './dtos/confirm-verification.dto';

@ApiTags('Verification')
@ApiBearerAuth('access-token')
@Controller('auth')
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('verify-email/request')
  @ApiOperation({ summary: 'Send a verification code to the current user\'s email' })
  requestEmailVerification(@CurrentUser() user: ICurrentUser) {
    return this.verificationService.requestEmailVerification(user.id);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('verify-email/confirm')
  @ApiOperation({ summary: 'Confirm the email verification code' })
  confirmEmailVerification(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: ConfirmVerificationDto,
  ) {
    return this.verificationService.confirmEmailVerification(user.id, dto.code);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('verify-phone/request')
  @ApiOperation({ summary: 'Send a verification code to the current user\'s phone' })
  requestPhoneVerification(@CurrentUser() user: ICurrentUser) {
    return this.verificationService.requestPhoneVerification(user.id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('verify-phone/confirm')
  @ApiOperation({ summary: 'Confirm the phone verification code' })
  confirmPhoneVerification(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: ConfirmVerificationDto,
  ) {
    return this.verificationService.confirmPhoneVerification(user.id, dto.code);
  }
}