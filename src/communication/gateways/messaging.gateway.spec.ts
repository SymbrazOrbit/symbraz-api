import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { JwtProvider } from '../../auth/providers/jwt.provider';
import { UserService } from '../../user/user.service';
import { UserStatus } from '../../common/enums/user-status.enum';
import { User } from '../../user/user.entity';
import { CommunicationService } from '../communication.service';
import { MessagingGateway } from './messaging.gateway';
import { MessagingRateLimiter } from './messaging-rate-limiter';
import { Server } from 'socket.io';
import { MessageResponseDto } from '../dtos/message-response.dto';

type GatewaySocket = Parameters<MessagingGateway['handleConnection']>[0];

const CONVERSATION_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_CONVERSATION_ID = '22222222-2222-4222-8222-222222222222';

function createClient(token = 'access-token') {
  const toEmit = jest.fn();
  const join = jest.fn().mockResolvedValue(undefined);
  const disconnect = jest.fn();
  const emit = jest.fn();
  const to = jest.fn().mockReturnValue({ emit: toEmit });
  const client = {
    id: 'socket-1',
    connected: true,
    data: {},
    handshake: { auth: { token } },
    join,
    disconnect,
    emit,
    to,
  } as unknown as GatewaySocket;

  return { client, join, disconnect, emit, to, toEmit };
}

describe('MessagingGateway', () => {
  let gateway: MessagingGateway;
  let jwtProvider: { verifyAccessToken: jest.Mock };
  let userService: { getById: jest.Mock };
  let communicationService: {
    listConversationIdsForUser: jest.Mock;
    isParticipant: jest.Mock;
    sendMessage: jest.Mock;
    markConversationRead: jest.Mock;
  };
  let rateLimiter: { consume: jest.Mock };
  let serverEmit: jest.Mock;

  const activeUser = {
    id: 'user-1',
    status: UserStatus.ACTIVE,
  } as User;

  beforeEach(async () => {
    jest.useFakeTimers();
    jwtProvider = { verifyAccessToken: jest.fn() };
    userService = { getById: jest.fn().mockResolvedValue(activeUser) };
    communicationService = {
      listConversationIdsForUser: jest
        .fn()
        .mockResolvedValue([CONVERSATION_ID, OTHER_CONVERSATION_ID]),
      isParticipant: jest.fn(),
      sendMessage: jest.fn(),
      markConversationRead: jest.fn(),
    };
    rateLimiter = { consume: jest.fn().mockReturnValue(true) };
    serverEmit = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagingGateway,
        { provide: JwtProvider, useValue: jwtProvider },
        { provide: UserService, useValue: userService },
        { provide: CommunicationService, useValue: communicationService },
        { provide: MessagingRateLimiter, useValue: rateLimiter },
      ],
    }).compile();

    gateway = module.get(MessagingGateway);
    gateway.server = {
      to: jest.fn().mockReturnValue({ emit: serverEmit }),
    } as unknown as Server;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function mockValidToken(expiresInSeconds = 60): void {
    jwtProvider.verifyAccessToken.mockReturnValue({
      sub: 'user-1',
      email: 'user@example.com',
      roles: [],
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    });
  }

  describe('handleConnection', () => {
    it('auto-joins the user room and all participant conversation rooms', async () => {
      mockValidToken();
      const { client, join, disconnect } = createClient();

      await gateway.handleConnection(client);

      expect(join).toHaveBeenCalledWith('user:user-1');
      expect(join).toHaveBeenCalledWith(CONVERSATION_ID);
      expect(join).toHaveBeenCalledWith(OTHER_CONVERSATION_ID);
      expect(client.data.userId).toBe('user-1');
      expect(disconnect).not.toHaveBeenCalled();

      gateway.handleDisconnect(client);
    });

    it('disconnects the socket when the access token expires', async () => {
      mockValidToken(60);
      const { client, disconnect } = createClient();

      await gateway.handleConnection(client);
      expect(disconnect).not.toHaveBeenCalled();

      jest.advanceTimersByTime(60_001);

      expect(disconnect).toHaveBeenCalledWith(true);
    });

    it('rejects blocked users and missing tokens', async () => {
      mockValidToken();
      userService.getById.mockResolvedValue({
        ...activeUser,
        status: UserStatus.SUSPENDED,
      });
      const blocked = createClient();

      await gateway.handleConnection(blocked.client);
      expect(blocked.disconnect).toHaveBeenCalled();
      expect(blocked.join).not.toHaveBeenCalled();

      mockValidToken();
      const missingToken = createClient('');
      await gateway.handleConnection(missingToken.client);
      expect(missingToken.disconnect).toHaveBeenCalled();
    });
  });

  describe('joinConversation', () => {
    it('returns a success ack and joins participants to the room', async () => {
      const { client, join } = createClient();
      client.data.userId = 'user-1';
      communicationService.isParticipant.mockResolvedValue(true);

      await expect(
        gateway.joinConversation(client, { conversationId: CONVERSATION_ID }),
      ).resolves.toEqual({ ok: true, message: 'Joined conversation' });
      expect(join).toHaveBeenCalledWith(CONVERSATION_ID);
    });

    it('returns a typed failure ack for non-participants', async () => {
      const { client, join } = createClient();
      client.data.userId = 'user-1';
      communicationService.isParticipant.mockResolvedValue(false);

      await expect(
        gateway.joinConversation(client, { conversationId: CONVERSATION_ID }),
      ).resolves.toEqual({
        ok: false,
        error: {
          code: 'FORBIDDEN',
          message: 'You are not a participant in this conversation',
        },
      });
      expect(join).not.toHaveBeenCalled();
    });
  });

  describe('sendMessage', () => {
    it('returns the created message ack and broadcasts newMessage', async () => {
      const { client } = createClient();
      client.data.userId = 'user-1';
      const message = {
        id: 'message-1',
        conversationId: CONVERSATION_ID,
        senderId: 'user-1',
        content: 'Hello',
      } as MessageResponseDto;
      communicationService.sendMessage.mockResolvedValue(message);

      await expect(
        gateway.sendMessage(client, {
          conversationId: CONVERSATION_ID,
          content: '  Hello  ',
        }),
      ).resolves.toEqual({ ok: true, message });

      expect(rateLimiter.consume).toHaveBeenCalledWith('user-1');
      expect(communicationService.sendMessage).toHaveBeenCalledWith(
        CONVERSATION_ID,
        'user-1',
        '  Hello  ',
      );
      expect(serverEmit).toHaveBeenCalledWith('newMessage', message);
    });

    it('returns a typed failure ack when sending fails', async () => {
      const { client } = createClient();
      client.data.userId = 'user-1';
      communicationService.sendMessage.mockRejectedValue(
        new ForbiddenException('Not a participant'),
      );

      await expect(
        gateway.sendMessage(client, {
          conversationId: CONVERSATION_ID,
          content: 'Hello',
        }),
      ).resolves.toEqual({
        ok: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Not a participant',
        },
      });
      expect(serverEmit).not.toHaveBeenCalled();
    });

    it('rejects empty content and rate-limited sends', async () => {
      const { client } = createClient();
      client.data.userId = 'user-1';

      await expect(
        gateway.sendMessage(client, {
          conversationId: CONVERSATION_ID,
          content: '   ',
        }),
      ).resolves.toMatchObject({
        ok: false,
        error: { code: 'BAD_REQUEST' },
      });
      expect(communicationService.sendMessage).not.toHaveBeenCalled();

      rateLimiter.consume.mockReturnValue(false);
      await expect(
        gateway.sendMessage(client, {
          conversationId: CONVERSATION_ID,
          content: 'Hello',
        }),
      ).resolves.toMatchObject({
        ok: false,
        error: { code: 'RATE_LIMITED' },
      });
    });
  });

  it('broadcasts typing without persisting it', async () => {
    const { client, to, toEmit } = createClient();
    client.data.userId = 'user-1';
    communicationService.isParticipant.mockResolvedValue(true);

    await expect(
      gateway.typing(client, {
        conversationId: CONVERSATION_ID,
        isTyping: true,
      }),
    ).resolves.toEqual({ ok: true, message: 'Typing state broadcast' });

    expect(to).toHaveBeenCalledWith(CONVERSATION_ID);
    expect(toEmit).toHaveBeenCalledWith('typing', {
      conversationId: CONVERSATION_ID,
      userId: 'user-1',
      isTyping: true,
    });
    expect(communicationService.sendMessage).not.toHaveBeenCalled();
  });

  it('marks a conversation read and emits conversationRead', async () => {
    const { client } = createClient();
    client.data.userId = 'user-1';
    const lastReadAt = new Date('2026-12-15T12:00:00.000Z');
    communicationService.markConversationRead.mockResolvedValue({
      read: true,
      lastReadAt,
    });

    await expect(
      gateway.markRead(client, { conversationId: CONVERSATION_ID }),
    ).resolves.toEqual({ ok: true, message: 'Conversation marked as read' });

    expect(communicationService.markConversationRead).toHaveBeenCalledWith(
      CONVERSATION_ID,
      'user-1',
    );
    expect(serverEmit).toHaveBeenCalledWith('conversationRead', {
      conversationId: CONVERSATION_ID,
      userId: 'user-1',
      lastReadAt,
    });
  });
});
