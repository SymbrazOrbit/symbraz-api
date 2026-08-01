import { Injectable } from '@nestjs/common';
import { EmployerProfileCoreProvider } from './providers/employer-profile-core.provider';
import { UpdateEmployerProfileDto } from './dtos/update-employer-profile.dto';
import { EmployerProfile } from './entities/employer-profile.entity';
import { UserService } from '../user/user.service';
import { UserRole } from '../common/enums/user-role.enum';

@Injectable()
export class EmployerProfileService {
  constructor(
    private readonly coreProvider: EmployerProfileCoreProvider,
    private readonly userService: UserService,
  ) {}

  async createOrGetMyProfile(userId: string): Promise<EmployerProfile> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);

    await this.userService.addRole(userId, UserRole.EMPLOYER);

    return profile;
  }

  async getByUserId(userId: string): Promise<EmployerProfile> {
    return this.coreProvider.findByUserId(userId);
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateEmployerProfileDto,
  ): Promise<EmployerProfile> {
    return this.coreProvider.update(userId, dto);
  }
}
