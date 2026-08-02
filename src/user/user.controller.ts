import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { UserService } from './user.service';
import { UserResponseDto } from './dtos/user-response.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from 'src/common/dtos/error-response.dto';
import { ApiStandardResponse } from 'src/common/decorators/api-standard-response.decorator';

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

  @Get(':id')
  @ApiOperation({
    summary: 'Get a user by id',
    description:
      'No visibility/privacy filtering yet, every authenticated caller sees the same fields ' +
      'regardless of relationship to the target user. This will change once per-field privacy ' +
      'controls are implemented.',
  })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiStandardResponse(UserResponseDto)
  @ApiResponse({
    status: 404,
    description: 'User not found',
    type: ErrorResponseDto,
  })
  async getById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserResponseDto> {
    const user = await this.userService.getById(id);

    return UserResponseDto.fromEntity(user);
  }
}
