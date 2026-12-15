import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
  WsException,
} from '@nestjs/websockets';
import { UseFilters } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { JwtProvider } from '../../auth/providers/jwt.provider';
import { UserService } from '../../user/user.service';
import { BLOCKED_USER_STATUSES } from '../../common/constants/blocked-user-statuses.constant';
import { corsOrigin } from '../../config/cors.config';
import { CommunicationService } from '../communication.service';
import { MessageResponseDto } from '../dtos/message-response.dto';
import { MessagingExceptionFilter } from './messaging-exception.filter';
import { toMessagingErrorPayload } from './messaging-error.util';
import {
  MessagingAck,
  MessagingAckFailure,
} from './interfaces/messaging-ack.interface';
import { MessagingRateLimiter } from './messaging-rate-limiter';

interface IAuthenticatedSocket extends Socket {
  data: {
    userId?: string;
    expiryTimer?: ReturnType<typeof setTimeout>;
  };
}

interface JoinConversationPayload {
  conversationId?: unknown;
}

interface SendMessagePayload {
  conversationId?: unknown;
  content?: unknown;
}

interface TypingPayload {
  conversationId?: unknown;
  isTyping?: unknown;
}

@WebSocketGateway({
  namespace: 'messaging',
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
})
@UseFilters(MessagingExceptionFilter)
export class MessagingGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(MessagingGateway.name);

  constructor(
    private readonly jwtProvider: JwtProvider,
    private readonly communicationService: CommunicationService,
    private readonly userService: UserService,
    private readonly rateLimiter: MessagingRateLimiter,
  ) {}

  async handleConnection(client: IAuthenticatedSocket): Promise<void> {
    try {
      const token: unknown = client.handshake.auth?.token;

      if (typeof token !== 'string' || !token.trim()) {
        client.disconnect();
        return;
      }

      const payload = this.jwtProvider.verifyAccessToken(token);

      if (!payload.sub || typeof payload.exp !== 'number') {
        client.disconnect();
        return;
      }

      const expiresAt = payload.exp * 1000;
      const timeUntilExpiry = expiresAt - Date.now();

      if (timeUntilExpiry <= 0) {
        client.disconnect();
        return;
      }

      const user = await this.userService.getById(payload.sub);

      if (BLOCKED_USER_STATUSES.includes(user.status)) {
        client.disconnect();
        return;
      }

      if (!client.connected) {
        return;
      }

      const conversationIds =
        await this.communicationService.listConversationIdsForUser(user.id);

      if (!client.connected) {
        return;
      }

      client.data.userId = user.id;
      await client.join(`user:${user.id}`);
      for (const conversationId of conversationIds) {
        await client.join(conversationId);
      }

      client.data.expiryTimer = setTimeout(() => {
        client.disconnect(true);
      }, timeUntilExpiry);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: IAuthenticatedSocket): void {
    if (client.data.expiryTimer) {
      clearTimeout(client.data.expiryTimer);
      client.data.expiryTimer = undefined;
    }

    this.logger.debug(`Socket disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinConversation')
  async joinConversation(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() data: JoinConversationPayload,
  ): Promise<MessagingAck<string>> {
    const userId = client.data.userId;

    if (!userId) {
      return this.unauthorizedAck();
    }

    if (!data || typeof data.conversationId !== 'string') {
      return this.badRequestAck('conversationId is required');
    }

    if (!isUUID(data.conversationId)) {
      return this.badRequestAck('conversationId must be a valid UUID');
    }

    try {
      const isParticipant = await this.communicationService.isParticipant(
        data.conversationId,
        userId,
      );

      if (!isParticipant) {
        throw new WsException({
          code: 'FORBIDDEN',
          message: 'You are not a participant in this conversation',
        });
      }

      await client.join(data.conversationId);
      return {
        ok: true,
        message: 'Joined conversation',
      };
    } catch (error) {
      return this.failureAck(error);
    }
  }

  @SubscribeMessage('sendMessage')
  async sendMessage(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() data: SendMessagePayload,
  ): Promise<MessagingAck<MessageResponseDto>> {
    const userId = client.data.userId;

    if (!userId) {
      return this.unauthorizedAck();
    }

    if (!this.rateLimiter.consume(userId)) {
      return {
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many messages, slow down',
        },
      };
    }

    if (!data || typeof data.conversationId !== 'string') {
      return this.badRequestAck('conversationId is required');
    }

    if (!isUUID(data.conversationId)) {
      return this.badRequestAck('conversationId must be a valid UUID');
    }

    if (typeof data.content !== 'string' || data.content.trim().length === 0) {
      return this.badRequestAck('Message content cannot be empty');
    }

    try {
      const message = await this.communicationService.sendMessage(
        data.conversationId,
        userId,
        data.content,
      );

      this.server.to(data.conversationId).emit('newMessage', message);
      return { ok: true, message };
    } catch (error) {
      return this.failureAck(error);
    }
  }

  @SubscribeMessage('typing')
  async typing(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() data: TypingPayload,
  ): Promise<MessagingAck<string>> {
    const userId = client.data.userId;

    if (!userId) {
      return this.unauthorizedAck();
    }

    if (!data || typeof data.conversationId !== 'string') {
      return this.badRequestAck('conversationId is required');
    }

    if (!isUUID(data.conversationId)) {
      return this.badRequestAck('conversationId must be a valid UUID');
    }

    if (typeof data.isTyping !== 'boolean') {
      return this.badRequestAck('isTyping must be a boolean');
    }

    try {
      const isParticipant = await this.communicationService.isParticipant(
        data.conversationId,
        userId,
      );

      if (!isParticipant) {
        throw new WsException({
          code: 'FORBIDDEN',
          message: 'You are not a participant in this conversation',
        });
      }

      client.to(data.conversationId).emit('typing', {
        conversationId: data.conversationId,
        userId,
        isTyping: data.isTyping,
      });

      return { ok: true, message: 'Typing state broadcast' };
    } catch (error) {
      return this.failureAck(error);
    }
  }

  @SubscribeMessage('markRead')
  async markRead(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() data: JoinConversationPayload,
  ): Promise<MessagingAck<string>> {
    const userId = client.data.userId;

    if (!userId) {
      return this.unauthorizedAck();
    }

    if (!data || typeof data.conversationId !== 'string') {
      return this.badRequestAck('conversationId is required');
    }

    if (!isUUID(data.conversationId)) {
      return this.badRequestAck('conversationId must be a valid UUID');
    }

    try {
      const result = await this.communicationService.markConversationRead(
        data.conversationId,
        userId,
      );

      this.server.to(data.conversationId).emit('conversationRead', {
        conversationId: data.conversationId,
        userId,
        lastReadAt: result.lastReadAt,
      });

      return { ok: true, message: 'Conversation marked as read' };
    } catch (error) {
      return this.failureAck(error);
    }
  }

  private unauthorizedAck(): MessagingAckFailure {
    return {
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Socket is not authenticated',
      },
    };
  }

  private badRequestAck(message: string): MessagingAckFailure {
    return {
      ok: false,
      error: {
        code: 'BAD_REQUEST',
        message,
      },
    };
  }

  private failureAck(error: unknown): MessagingAckFailure {
    return {
      ok: false,
      error: toMessagingErrorPayload(error),
    };
  }
}
