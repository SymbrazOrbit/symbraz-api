import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { VerificationService } from './verification.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { ConfirmVerificationDto } from './dtos/confirm-verification.dto';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';
import { ApiStandardResponse } from '../common/decorators/api-standard-response.decorator';
import { VerificationRequestResponseDto } from './dtos/verification-request-response.dto';
import { VerificationConfirmResponseDto } from './dtos/verification-confirm-response.dto';

@ApiTags('Verification')
@ApiBearerAuth('access-token')
@Controller('auth')
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('verify-email/request')
  @ApiOperation({
    summary: "Send a verification code to the current user's email",
  })
  @ApiStandardResponse(VerificationRequestResponseDto, 201)
  @ApiResponse({
    status: 400,
    type: ErrorResponseDto,
    description: 'Validation failed',
  })
  @ApiResponse({
    status: 409,
    type: ErrorResponseDto,
    description: 'Email is already verified',
  })
  requestEmailVerification(@CurrentUser() user: ICurrentUser) {
    return this.verificationService.requestEmailVerification(user.id);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-email/confirm')
  @ApiOperation({ summary: 'Confirm the email verification code' })
  @ApiStandardResponse(VerificationConfirmResponseDto)
  @ApiResponse({
    status: 400,
    type: ErrorResponseDto,
    description: 'Invalid or expired verification code, or too many attempts',
  })
  @ApiResponse({
    status: 409,
    type: ErrorResponseDto,
    description: 'Email is already verified',
  })
  confirmEmailVerification(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: ConfirmVerificationDto,
  ) {
    return this.verificationService.confirmEmailVerification(user.id, dto.code);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('verify-phone/request')
  @ApiOperation({
    summary: "Send a verification code to the current user's phone",
  })
  @ApiStandardResponse(VerificationRequestResponseDto, 201)
  @ApiResponse({
    status: 400,
    type: ErrorResponseDto,
    description: 'Validation failed',
  })
  @ApiResponse({
    status: 409,
    type: ErrorResponseDto,
    description: 'No phone number on file, or phone is already verified',
  })
  requestPhoneVerification(@CurrentUser() user: ICurrentUser) {
    return this.verificationService.requestPhoneVerification(user.id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-phone/confirm')
  @ApiOperation({ summary: 'Confirm the phone verification code' })
  @ApiStandardResponse(VerificationConfirmResponseDto)
  @ApiResponse({
    status: 400,
    type: ErrorResponseDto,
    description: 'Invalid or expired verification code, or too many attempts',
  })
  @ApiResponse({
    status: 409,
    type: ErrorResponseDto,
    description: 'Phone number is already verified',
  })
  confirmPhoneVerification(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: ConfirmVerificationDto,
  ) {
    return this.verificationService.confirmPhoneVerification(user.id, dto.code);
  }
}
