import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EmployerProfileService } from './employer-profile.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { UpdateEmployerProfileDto } from './dtos/update-employer-profile.dto';
import { EmployerProfile } from './entities/employer-profile.entity';
import { ApiStandardResponse } from 'src/common/decorators/api-standard-response.decorator';
import { EmployerProfileCreationResponseDto } from './dtos/employer-profile-creation-response.dto';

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
      'Also grants the EMPLOYER role on the account if not already present. ' +
      'Returns fresh accessToken/refreshToken reflecting the newly granted role, ' +
      'the frontend should replace its stored tokens with these.',
  })
  @ApiStandardResponse(EmployerProfileCreationResponseDto, 201)
  createOrGetMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.employerProfileService.createOrGetMyProfile(user.id);
  }

  @Get('me')
  @ApiOperation({ summary: "Get the current user's employer profile" })
  @ApiStandardResponse(EmployerProfile)
  getMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.employerProfileService.getByUserId(user.id);
  }

  @Patch('me')
  @ApiOperation({
    summary: "Update the current user's employer profile",
    description:
      'Setting organizationId requires the caller to be an active member of that organization; otherwise a 403 is returned.',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not an active member of this organization',
  })
  @ApiStandardResponse(EmployerProfile)
  updateMyProfile(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateEmployerProfileDto,
  ) {
    return this.employerProfileService.updateMyProfile(user.id, dto);
  }
}
