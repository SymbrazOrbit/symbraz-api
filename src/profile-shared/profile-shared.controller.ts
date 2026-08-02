import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ProfileSharedService } from './profile-shared.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { UpdateVisibilitySettingsDto } from './dtos/update-visibility-settings.dto';
import { VerificationBadge } from './entities/verification-badge.entity';
import { ProfileVisibilitySetting } from './entities/profile-visibility-setting.entity';
import {
  ApiStandardArrayResponse,
  ApiStandardResponse,
} from 'src/common/decorators/api-standard-response.decorator';

@ApiTags('Profile - Shared')
@ApiBearerAuth('access-token')
@Controller('profile')
export class ProfileSharedController {
  constructor(private readonly profileSharedService: ProfileSharedService) {}

  @Get('badges/me')
  @ApiOperation({
    summary: 'List active verification badges for the current user',
  })
  @ApiStandardArrayResponse(VerificationBadge)
  listMyBadges(@CurrentUser() user: ICurrentUser) {
    return this.profileSharedService.listBadges(user.id);
  }

  @Get('badges/:userId')
  @ApiOperation({ summary: 'List active verification badges for any user' })
  @ApiStandardArrayResponse(VerificationBadge)
  listBadgesForUser(@Param('userId') userId: string) {
    return this.profileSharedService.listBadges(userId);
  }

  @Get('visibility/me')
  @ApiOperation({
    summary: "Get the current user's privacy/visibility settings",
  })
  @ApiStandardResponse(ProfileVisibilitySetting)
  getMyVisibilitySettings(@CurrentUser() user: ICurrentUser) {
    return this.profileSharedService.getVisibilitySettings(user.id);
  }

  @Patch('visibility/me')
  @ApiOperation({
    summary: "Update the current user's privacy/visibility settings",
  })
  @ApiStandardResponse(ProfileVisibilitySetting)
  updateMyVisibilitySettings(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateVisibilitySettingsDto,
  ) {
    return this.profileSharedService.updateVisibilitySettings(user.id, dto);
  }
}
