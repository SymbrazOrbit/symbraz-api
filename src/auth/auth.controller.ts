import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dtos/register.dto';
import { RefreshTokenDto } from './dtos/refresh-token.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthTokensResponseDto } from './dtos/auth-tokens-response.dto';
import { ErrorResponseDto } from 'src/common/dtos/error-response.dto';
import { LoginDto } from './dtos/login.dto';
import { ApiStandardResponse } from 'src/common/decorators/api-standard-response.decorator';
import { Throttle } from '@nestjs/throttler';

const AUTH_THROTTLE = { default: { ttl: 60_000, limit: 5 } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('register')
  @ApiOperation({
    summary: 'Register a new account',
    description:
      'Creates a User with no roles assigned yet. Returns tokens immediately, no email ' +
      'verification step exists yet, the account can call authenticated endpoints right away.',
  })
  @ApiStandardResponse(AuthTokensResponseDto, 201)
  @ApiResponse({
    status: 409,
    description: 'Email or phone already registered',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests, slow down',
    type: ErrorResponseDto,
  })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiStandardResponse(AuthTokensResponseDto)
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials, or account cannot sign in',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests, slow down',
    type: ErrorResponseDto,
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({
    summary: 'Exchange a refresh token for a new token pair',
    description:
      'The supplied refreshToken is single-use, it is revoked as soon as this call succeeds. ' +
      'The response contains a new refreshToken, discard the old one.',
  })
  @ApiStandardResponse(AuthTokensResponseDto)
  @ApiResponse({
    status: 401,
    description: 'Refresh token invalid, expired, or already used',
    type: ErrorResponseDto,
  })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  @ApiOperation({ summary: 'Revoke a refresh token' })
  @ApiResponse({
    status: 204,
    description: 'Token revoked, no content returned',
  })
  async logout(@Body() dto: RefreshTokenDto) {
    await this.authService.logout(dto.refreshToken);
  }

  @ApiBearerAuth('access-token')
  @Get('me')
  @ApiOperation({
    summary: 'Decode the current access token',
    description:
      'Lightweight check, does not hit the database. For full profile data use GET /users/me.',
  })
  me(@CurrentUser() user: ICurrentUser) {
    return user;
  }
}
