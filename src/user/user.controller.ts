import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { UserService } from './user.service';
import { UserResponseDto } from './dtos/user-response.dto';
import { UserPublicResponseDto } from './dtos/user-public-response.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from 'src/common/dtos/error-response.dto';
import { ApiStandardResponse } from 'src/common/decorators/api-standard-response.decorator';
import { SetPrimaryRoleDto } from './dtos/set-primary-role.dto';
import { UpdateUserDto } from './dtos/update-user.dto';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('me')
  @ApiOperation({
    summary: "Get the current authenticated user's full profile",
  })
  @ApiStandardResponse(UserResponseDto)
  async getCurrentUser(
    @CurrentUser() currentUser: ICurrentUser,
  ): Promise<UserResponseDto> {
    const user = await this.userService.getById(currentUser.id);

    return UserResponseDto.fromEntity(user);
  }

  @Patch('me')
  @ApiOperation({
    summary: "Update the current user's profile fields",
    description:
      'Used both for onboarding (country/city/timezone/preferredLanguage) and later profile editing.',
  })
  @ApiStandardResponse(UserResponseDto)
  async updateCurrentUser(
    @CurrentUser() currentUser: ICurrentUser,
    @Body() dto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    const user = await this.userService.updateMe(currentUser.id, dto);

    return UserResponseDto.fromEntity(user);
  }

  @Patch('me/primary-role')
  @ApiOperation({
    summary: "Set which of the current user's roles is primary",
    description:
      'The role must already be present in roles (i.e. the corresponding profile ' +
      'must already exist) before it can be set as primary. Used when a user holds ' +
      'multiple roles and wants to change which dashboard they land on by default.',
  })
  @ApiStandardResponse(UserResponseDto)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'The caller does not hold the requested role yet',
  })
  async setPrimaryRole(
    @CurrentUser() currentUser: ICurrentUser,
    @Body() dto: SetPrimaryRoleDto,
  ): Promise<UserResponseDto> {
    const user = await this.userService.setPrimaryRole(
      currentUser.id,
      dto.role,
    );

    return UserResponseDto.fromEntity(user);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a user by id',
    description:
      'No visibility/privacy filtering yet, every authenticated caller sees the same fields ' +
      'regardless of relationship to the target user. This will change once per-field privacy ' +
      'controls are implemented.',
  })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiStandardResponse(UserPublicResponseDto)
  @ApiResponse({
    status: 404,
    description: 'User not found',
    type: ErrorResponseDto,
  })
  async getById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserPublicResponseDto> {
    const user = await this.userService.getById(id);

    return UserPublicResponseDto.fromEntity(user);
  }
}
