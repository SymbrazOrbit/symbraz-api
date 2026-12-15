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
import { EmployerProfileResponseDto } from './dtos/employer-profile-response.dto';
import { ApiStandardResponse } from 'src/common/decorators/api-standard-response.decorator';
import { EmployerProfileCreationResponseDto } from './dtos/employer-profile-creation-response.dto';
import { CreateOrganizationDto } from '../organization/dtos/create-organization.dto';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';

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
  @ApiOperation({
    summary: "Get the current user's employer profile",
    description:
      'Employer profiles stay thin. For organization accounts, the response includes the linked organization summary with company fields and verificationStatus. Company details are never stored on this profile.',
  })
  @ApiStandardResponse(EmployerProfileResponseDto)
  getMyProfile(@CurrentUser() user: ICurrentUser) {
    return this.employerProfileService.getByUserId(user.id);
  }

  @Patch('me')
  @ApiOperation({
    summary: "Update the current user's employer profile",
    description:
      'Accepts only accountType, organizationId, and hiringInterests. Send company name, industry, size, website, description, and location to PATCH /organizations/:id when accountType is organization. Individual employers should send only hiringInterests. Sending company fields here is rejected by the global whitelist.',
  })
  @ApiResponse({
    status: 400,
    type: ErrorResponseDto,
    description:
      'Validation failed. Company fields are not accepted here; edit the organization through PATCH /organizations/:id.',
  })
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'You are not an active member of this organization',
  })
  @ApiStandardResponse(EmployerProfileResponseDto)
  updateMyProfile(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateEmployerProfileDto,
  ) {
    return this.employerProfileService.updateMyProfile(user.id, dto);
  }

  @Post('me/organization')
  @ApiOperation({
    summary: 'Create and link an organization for the current employer',
    description:
      'Creates an organization owned by the caller with an active OWNER membership, links it to the employer profile, and sets accountType to organization. Company fields are supplied as CreateOrganizationDto fields and can be edited later through PATCH /organizations/:id. The response includes the linked organization summary and verificationStatus.',
  })
  @ApiStandardResponse(EmployerProfileResponseDto, 201)
  createAndLinkOrganization(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.employerProfileService.createAndLinkOrganization(user.id, dto);
  }
}
