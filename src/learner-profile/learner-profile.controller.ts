import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { LearnerProfileService } from './learner-profile.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { UpdateLearnerProfileDto } from './dtos/update-learner-profile.dto';
import { LearnerProfile } from './entities/learner-profile.entity';

@ApiTags('Learner Profile')
@ApiBearerAuth('access-token')
@Controller('learner-profiles')
export class LearnerProfileController {
  constructor(private readonly learnerProfileService: LearnerProfileService) {}

  @Post('me')
  @ApiOperation({
    summary: "Create (or fetch) the current user's learner profile",
    description:
      'Also grants the LEARNER role on the account if not already present.',
  })
  @ApiOkResponse({ type: LearnerProfile })
  createOrGetMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.learnerProfileService.createOrGetMyProfile(user.id);
  }

  @Get('me')
  @ApiOperation({ summary: "Get the current user's learner profile" })
  @ApiOkResponse({ type: LearnerProfile })
  getMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.learnerProfileService.getByUserId(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: "Update the current user's learner profile" })
  @ApiOkResponse({ type: LearnerProfile })
  updateMyProfile(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateLearnerProfileDto,
  ) {
    return this.learnerProfileService.updateMyProfile(user.id, dto);
  }

  @Post('me/saved-tutors/:tutorUserId')
  @ApiOperation({ summary: 'Save a tutor for quick access' })
  @ApiOkResponse({ type: LearnerProfile })
  addSavedTutor(
    @CurrentUser() user: ICurrentUser,
    @Param('tutorUserId', ParseUUIDPipe) tutorUserId: string,
  ) {
    return this.learnerProfileService.addSavedTutor(user.id, tutorUserId);
  }

  @Delete('me/saved-tutors/:tutorUserId')
  @ApiOperation({ summary: 'Remove a saved tutor' })
  @ApiOkResponse({ type: LearnerProfile })
  removeSavedTutor(
    @CurrentUser() user: ICurrentUser,
    @Param('tutorUserId', ParseUUIDPipe) tutorUserId: string,
  ) {
    return this.learnerProfileService.removeSavedTutor(user.id, tutorUserId);
  }
}
