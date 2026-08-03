import {
  Body,
  Controller,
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
import { CommunicationService } from './communication.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { SendMessageDto } from './dtos/send-message.dto';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Meeting } from './entities/meeting.entity';

@ApiTags('Communication')
@ApiBearerAuth('access-token')
@Controller()
export class CommunicationController {
  constructor(private readonly service: CommunicationService) {}

  @Get('conversations/me')
  @ApiOperation({ summary: 'List conversations the caller is part of' })
  @ApiOkResponse({ type: Conversation, isArray: true })
  listMyConversations(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyConversations(user.id);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Get message history for a conversation' })
  @ApiOkResponse({ type: Message, isArray: true })
  listMessages(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.listMessages(id, user.id);
  }

  @Post('messages')
  @ApiOperation({
    summary:
      'Send a message via REST (fallback, prefer the WebSocket gateway for live delivery)',
  })
  @ApiOkResponse({ type: Message })
  sendMessage(@CurrentUser() user: ICurrentUser, @Body() dto: SendMessageDto) {
    return this.service.sendMessage(dto.conversationId, user.id, dto.content);
  }

  @Patch('conversations/:id/read')
  @ApiOperation({ summary: 'Mark a conversation as read up to now' })
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.markConversationRead(id, user.id);
  }

  @Patch('meetings/:id/start')
  @ApiOperation({
    summary: 'Start a meeting (workspace state only)',
    description:
      'No real WebRTC/media-server integration exists yet, roomReference is a placeholder UUID, not a joinable room. Only participants of the meeting conversation may start it.',
  })
  @ApiOkResponse({ type: Meeting })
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
  @ApiOkResponse({ type: Meeting })
  endMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.endMeeting(id, user.id);
  }
}
