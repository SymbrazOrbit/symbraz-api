import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UserService } from '../user/user.service';
import { JwtProvider } from './providers/jwt.provider';
import { RegisterDto } from './dtos/register.dto';
import { UserStatus } from '../common/enums/user-status.enum';
import { IAuthTokens } from './interfaces/auth-tokens.interface';
import { User } from '../user/user.entity';
import { RefreshTokenProvider } from './providers/refresh-token.provider';
import { PasswordProvider } from './providers/password.provider';
import { LoginDto } from './dtos/login.dto';

const BLOCKED_LOGIN_STATUSES = [
  UserStatus.SUSPENDED,
  UserStatus.RESTRICTED,
  UserStatus.UNDER_REVIEW,
  UserStatus.DEACTIVATED_BY_USER,
  UserStatus.CLOSED,
];

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly passwordProvider: PasswordProvider,
    private readonly jwtProvider: JwtProvider,
    private readonly refreshTokenProvider: RefreshTokenProvider,
  ) {}

  async register(dto: RegisterDto): Promise<IAuthTokens> {
    const passwordHash = await this.passwordProvider.hash(dto.password);

    const user = await this.userService.createUser({
      firstName: dto.firstName,
      lastName: dto.lastName,
      displayName: dto.displayName,
      email: dto.email,
      phone: dto.phone,
      passwordHash,
      country: dto.country,
      state: dto.state,
      city: dto.city,
      timezone: dto.timezone,
      preferredLanguage: dto.preferredLanguage,
    });

    return this.issueTokens(user.id, user.email, user.roles);
  }

  async login(dto: LoginDto): Promise<IAuthTokens> {
    const user = await this.userService.getByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await this.passwordProvider.compare(
      dto.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (BLOCKED_LOGIN_STATUSES.includes(user.status)) {
      throw new UnauthorizedException(
        'This account cannot sign in, contact support',
      );
    }

    return this.issueTokens(user.id, user.email, user.roles);
  }

  async refresh(rawRefreshToken: string): Promise<IAuthTokens> {
    const userId =
      await this.refreshTokenProvider.verifyAndConsume(rawRefreshToken);
    const user = await this.userService.getById(userId);

    return this.issueTokens(user.id, user.email, user.roles);
  }

  async logout(rawRefreshToken: string): Promise<void> {
    await this.refreshTokenProvider.revoke(rawRefreshToken);
  }

  private async issueTokens(
    userId: string,
    email: string,
    roles: User['roles'],
  ): Promise<IAuthTokens> {
    const accessToken = this.jwtProvider.signAccessToken({
      sub: userId,
      email,
      roles,
    });
    const refreshToken = await this.refreshTokenProvider.issue(userId);

    return { accessToken, refreshToken };
  }

  async issueTokensForUser(userId: string): Promise<IAuthTokens> {
    const user = await this.userService.getById(userId);
    return this.issueTokens(user.id, user.email, user.roles);
  }
}
