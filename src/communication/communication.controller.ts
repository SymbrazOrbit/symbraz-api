import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiCursorPaginatedResponse,
  ApiPaginatedResponse,
  ApiStandardResponse,
} from '../common/decorators/api-standard-response.decorator';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';
import { CommunicationService } from './communication.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { SendMessageDto } from './dtos/send-message.dto';
import { Meeting } from './entities/meeting.entity';
import { MarkConversationReadResponseDto } from './dtos/mark-conversation-read-response.dto';
import { ConversationInboxItemDto } from './dtos/conversation-inbox-item.dto';
import { ListConversationsQueryDto } from './dtos/list-conversations-query.dto';
import { ListMessagesQueryDto } from './dtos/list-messages-query.dto';
import { MessageResponseDto } from './dtos/message-response.dto';
import { GetMeetingByEntityQueryDto } from './dtos/get-meeting-by-entity-query.dto';

@ApiTags('Communication')
@ApiBearerAuth('access-token')
@Controller()
export class CommunicationController {
  constructor(private readonly service: CommunicationService) {}

  @Get('conversations/me')
  @ApiOperation({
    summary: 'List conversations the caller is part of (paginated inbox)',
    description:
      'Each item includes its participants, latest message and the caller’s unread message count.',
  })
  @ApiPaginatedResponse(ConversationInboxItemDto)
  listMyConversations(
    @CurrentUser() user: ICurrentUser,
    @Query() query: ListConversationsQueryDto,
  ) {
    return this.service.listMyConversations(user.id, query);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({
    summary: 'Get message history for a conversation (cursor paginated)',
    description:
      'Messages are returned newest first. Pass the last returned message ID as `before` to fetch older messages.',
  })
  @ApiCursorPaginatedResponse(MessageResponseDto)
  @ApiResponse({
    status: 403,
    description: 'Caller is not a participant in this conversation',
    type: ErrorResponseDto,
  })
  listMessages(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.service.listMessages(id, user.id, query);
  }

  @Post('messages')
  @ApiOperation({
    summary:
      'Send a message via REST (fallback, prefer the WebSocket gateway for live delivery)',
  })
  @ApiStandardResponse(MessageResponseDto, 201)
  @ApiResponse({
    status: 400,
    description: 'Message content is empty or too long',
    type: ErrorResponseDto,
  })
  sendMessage(@CurrentUser() user: ICurrentUser, @Body() dto: SendMessageDto) {
    return this.service.sendMessage(dto.conversationId, user.id, dto.content);
  }

  @Patch('conversations/:id/read')
  @ApiOperation({ summary: 'Mark a conversation as read up to now' })
  @ApiStandardResponse(MarkConversationReadResponseDto)
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.markConversationRead(id, user.id);
  }

  @Get('meetings/by-entity')
  @ApiOperation({
    summary: 'Look up the meeting workspace for a booking or contract',
    description: 'Only participants in the meeting conversation may read it.',
  })
  @ApiStandardResponse(Meeting)
  @ApiResponse({
    status: 403,
    description: 'Caller is not a participant in this meeting',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'No meeting exists for this entity',
    type: ErrorResponseDto,
  })
  getMeetingByEntity(
    @CurrentUser() user: ICurrentUser,
    @Query() query: GetMeetingByEntityQueryDto,
  ) {
    return this.service.getMeetingForEntity(query.type, query.id, user.id);
  }

  @Patch('meetings/:id/start')
  @ApiOperation({
    summary: 'Start a meeting (workspace state only)',
    description:
      'No real WebRTC/media-server integration exists yet, roomReference is a placeholder UUID, not a joinable room. Only participants of the meeting conversation may start it.',
  })
  @ApiStandardResponse(Meeting)
  startMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.startMeeting(id, user.id);
  }

  @Patch('meetings/:id/end')
  @ApiOperation({
    summary: 'End a meeting',
    description: 'Only participants of the meeting conversation may end it.',
  })
  @ApiStandardResponse(Meeting)
  endMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.endMeeting(id, user.id);
  }
}
