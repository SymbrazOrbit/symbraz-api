import { Injectable } from '@nestjs/common';
import { EmployerProfileCoreProvider } from './providers/employer-profile-core.provider';
import { UpdateEmployerProfileDto } from './dtos/update-employer-profile.dto';
import {
  EmployerProfileResponseDto,
  toEmployerProfileResponse,
} from './dtos/employer-profile-response.dto';
import { UserService } from '../user/user.service';
import { UserRole } from '../common/enums/user-role.enum';
import { AccountType } from '../common/enums/account-type.enum';
import { IProfileCreationResult } from 'src/common/interfaces/profile-creation-result.interface';
import { AuthService } from 'src/auth/auth.service';
import { OrganizationService } from '../organization/organization.service';
import { CreateOrganizationDto } from '../organization/dtos/create-organization.dto';

@Injectable()
export class EmployerProfileService {
  constructor(
    private readonly coreProvider: EmployerProfileCoreProvider,
    private readonly userService: UserService,
    private readonly authService: AuthService,
    private readonly organizationService: OrganizationService,
  ) {}

  async createOrGetMyProfile(
    userId: string,
  ): Promise<IProfileCreationResult<EmployerProfileResponseDto>> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);

    await this.userService.addRole(userId, UserRole.EMPLOYER);

    const { accessToken, refreshToken } =
      await this.authService.issueTokensForUser(userId);

    return {
      profile: toEmployerProfileResponse(profile),
      accessToken,
      refreshToken,
    };
  }

  async getByUserId(userId: string): Promise<EmployerProfileResponseDto> {
    const profile = await this.coreProvider.findByUserId(userId);
    return toEmployerProfileResponse(profile);
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateEmployerProfileDto,
  ): Promise<EmployerProfileResponseDto> {
    await this.coreProvider.update(userId, dto);
    const profile = await this.coreProvider.findByUserId(userId);
    return toEmployerProfileResponse(profile);
  }

  async createAndLinkOrganization(
    userId: string,
    dto: CreateOrganizationDto,
  ): Promise<EmployerProfileResponseDto> {
    const organization = await this.organizationService.createOrganization(
      dto,
      userId,
    );

    await this.coreProvider.update(userId, {
      accountType: AccountType.ORGANIZATION,
      organizationId: organization.id,
    });

    const profile = await this.coreProvider.findByUserId(userId);
    return toEmployerProfileResponse(profile);
  }
}
