import { Injectable } from '@nestjs/common';
import { LearnerProfileCoreProvider } from './providers/learner-profile-core.provider';
import { UpdateLearnerProfileDto } from './dtos/update-learner-profile.dto';
import { LearnerProfile } from './entities/learner-profile.entity';
import { UserService } from '../user/user.service';
import { UserRole } from '../common/enums/user-role.enum';
import { IProfileCreationResult } from 'src/common/interfaces/profile-creation-result.interface';
import { AuthService } from 'src/auth/auth.service';

@Injectable()
export class LearnerProfileService {
  constructor(
    private readonly coreProvider: LearnerProfileCoreProvider,
    private readonly userService: UserService,
    private readonly authService: AuthService,
  ) {}

  async createOrGetMyProfile(
    userId: string,
  ): Promise<IProfileCreationResult<LearnerProfile>> {
    const profile = await this.coreProvider.getOrCreateForUser(userId);

    await this.userService.addRole(userId, UserRole.LEARNER);

    const { accessToken, refreshToken } =
      await this.authService.issueTokensForUser(userId);

    return { profile, accessToken, refreshToken };
  }

  async getByUserId(userId: string): Promise<LearnerProfile> {
    return this.coreProvider.findByUserId(userId);
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateLearnerProfileDto,
  ): Promise<LearnerProfile> {
    return this.coreProvider.update(userId, dto);
  }

  async addSavedTutor(
    userId: string,
    tutorUserId: string,
  ): Promise<LearnerProfile> {
    return this.coreProvider.addSavedTutor(userId, tutorUserId);
  }

  async removeSavedTutor(
    userId: string,
    tutorUserId: string,
  ): Promise<LearnerProfile> {
    return this.coreProvider.removeSavedTutor(userId, tutorUserId);
  }
}
