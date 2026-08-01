import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { EmployerProfileService } from './employer-profile.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { UpdateEmployerProfileDto } from './dtos/update-employer-profile.dto';
import { EmployerProfile } from './entities/employer-profile.entity';

@ApiTags('Employer Profile')
@ApiBearerAuth('access-token')
@Controller('employer-profiles')
export class EmployerProfileController {
  constructor(
    private readonly employerProfileService: EmployerProfileService,
  ) {}

  @Post('me')
  @ApiOperation({
    summary: "Create (or fetch) the current user's employer profile",
    description:
      'Also grants the EMPLOYER role on the account if not already present.',
  })
  @ApiOkResponse({ type: EmployerProfile })
  createOrGetMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.employerProfileService.createOrGetMyProfile(user.id);
  }

  @Get('me')
  @ApiOperation({ summary: "Get the current user's employer profile" })
  @ApiOkResponse({ type: EmployerProfile })
  getMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.employerProfileService.getByUserId(user.id);
  }

  @Patch('me')
  @ApiOperation({
    summary: "Update the current user's employer profile",
    description:
      'No ownership/membership check on organizationId yet, see README.',
  })
  @ApiOkResponse({ type: EmployerProfile })
  updateMyProfile(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateEmployerProfileDto,
  ) {
    return this.employerProfileService.updateMyProfile(user.id, dto);
  }
}
