import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtProvider } from '../../auth/providers/jwt.provider';
import { CommunicationService } from '../communication.service';

interface IAuthenticatedSocket extends Socket {
  data: { userId?: string };
}

@WebSocketGateway({ namespace: 'messaging', cors: { origin: '*' } })
export class MessagingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(MessagingGateway.name);

  constructor(
    private readonly jwtProvider: JwtProvider,
    private readonly communicationService: CommunicationService,
  ) {}

  handleConnection(client: IAuthenticatedSocket): void {
    try {
      const token = client.handshake.auth?.token as string | undefined;

      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtProvider.verifyAccessToken(token);
      client.data.userId = payload.sub;
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: IAuthenticatedSocket): void {
    this.logger.debug(`Socket disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinConversation')
  async joinConversation(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ): Promise<void> {
    const userId = client.data.userId;

    if (!userId) return;

    const isParticipant = await this.communicationService.isParticipant(
      data.conversationId,
      userId,
    );

    if (!isParticipant) return;

    await client.join(data.conversationId);
  }

  @SubscribeMessage('sendMessage')
  async sendMessage(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() data: { conversationId: string; content: string },
  ): Promise<void> {
    const userId = client.data.userId;

    if (!userId) return;

    const message = await this.communicationService.sendMessage(
      data.conversationId,
      userId,
      data.content,
    );

    this.server.to(data.conversationId).emit('newMessage', message);
  }
}