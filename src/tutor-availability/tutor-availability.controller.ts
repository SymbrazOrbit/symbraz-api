import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import {
  ApiStandardArrayResponse,
  ApiStandardResponse,
} from '../common/decorators/api-standard-response.decorator';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';
import { TutorAvailabilityService } from './tutor-availability.service';
import { CreateAvailabilityRuleDto } from './dtos/create-availability-rule.dto';
import { UpdateAvailabilityRuleDto } from './dtos/update-availability-rule.dto';
import { CreateAvailabilityExceptionDto } from './dtos/create-availability-exception.dto';
import { MyAvailabilityResponseDto } from './dtos/my-availability-response.dto';
import { AvailabilityRule } from './entities/availability-rule.entity';
import { AvailabilityException } from './entities/availability-exception.entity';

type ReplaceWeeklyRulesBody =
  | CreateAvailabilityRuleDto[]
  | { rules: CreateAvailabilityRuleDto[]; timezone?: string };

@ApiTags('Tutor Availability')
@ApiBearerAuth('access-token')
@Controller('tutor-availability')
export class TutorAvailabilityController {
  constructor(
    private readonly tutorAvailabilityService: TutorAvailabilityService,
  ) {}

  @Get('me')
  @ApiOperation({
    summary: "Get the current tutor's weekly rules and upcoming exceptions",
  })
  @ApiStandardResponse(MyAvailabilityResponseDto)
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Tutor profile not found',
  })
  getMyAvailability(@CurrentUser() user: ICurrentUser) {
    return this.tutorAvailabilityService.getMyAvailability(user.id);
  }

  @Post('me/rules')
  @ApiOperation({ summary: 'Create an availability rule' })
  @ApiStandardResponse(AvailabilityRule, 201)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Invalid day, time range, or timezone',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'Authenticated tutor profile required',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Rule overlaps an existing active rule for the same day',
  })
  createRule(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateAvailabilityRuleDto,
  ) {
    return this.tutorAvailabilityService.createRule(user.id, dto);
  }

  @Patch('me/rules/:id')
  @ApiOperation({ summary: 'Update an availability rule (owner only)' })
  @ApiStandardResponse(AvailabilityRule)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Invalid day, time range, or timezone',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: "You do not own this tutor's availability rule",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Availability rule not found',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Rule overlaps an existing active rule for the same day',
  })
  updateRule(
    @CurrentUser() user: ICurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAvailabilityRuleDto,
  ) {
    return this.tutorAvailabilityService.updateRule(user.id, id, dto);
  }

  @Delete('me/rules/:id')
  @ApiOperation({ summary: 'Delete an availability rule (owner only)' })
  @ApiStandardResponse(AvailabilityRule)
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: "You do not own this tutor's availability rule",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Availability rule not found',
  })
  deleteRule(
    @CurrentUser() user: ICurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tutorAvailabilityService.deleteRule(user.id, id);
  }

  @Put('me/rules')
  @ApiOperation({
    summary: 'Replace the whole weekly schedule atomically',
    description:
      'Accepts either an array of rules or { rules: [...], timezone? }. All existing rules are replaced in one transaction. Overlaps are rejected with 409.',
  })
  @ApiBody({
    description:
      'Array of rules, or an object with a rules array and optional timezone',
    schema: {
      oneOf: [
        {
          type: 'array',
          items: { $ref: getSchemaPath(CreateAvailabilityRuleDto) },
        },
        {
          type: 'object',
          required: ['rules'],
          properties: {
            timezone: { type: 'string', example: 'Africa/Lagos' },
            rules: {
              type: 'array',
              items: { $ref: getSchemaPath(CreateAvailabilityRuleDto) },
            },
          },
        },
      ],
    },
  })
  @ApiStandardArrayResponse(AvailabilityRule)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Invalid rule, time range, timezone, or body shape',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Rules in the replacement schedule overlap each other',
  })
  replaceWeeklyRules(
    @CurrentUser() user: ICurrentUser,
    @Body() body: ReplaceWeeklyRulesBody,
  ) {
    return this.tutorAvailabilityService.replaceWeeklyRules(user.id, body);
  }

  @Post('me/exceptions')
  @ApiOperation({ summary: 'Add a day off or custom-hours exception' })
  @ApiStandardResponse(AvailabilityException, 201)
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Invalid date/type, or custom_hours is missing a valid startTime and endTime',
  })
  createException(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateAvailabilityExceptionDto,
  ) {
    return this.tutorAvailabilityService.createException(user.id, dto);
  }

  @Delete('me/exceptions/:id')
  @ApiOperation({ summary: 'Remove an availability exception (owner only)' })
  @ApiStandardResponse(AvailabilityException)
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: "You do not own this tutor's availability exception",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Availability exception not found',
  })
  deleteException(
    @CurrentUser() user: ICurrentUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tutorAvailabilityService.deleteException(user.id, id);
  }
}
