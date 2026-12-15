import { ArgumentsHost, ForbiddenException } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { MessagingExceptionFilter } from './messaging-exception.filter';
import { toMessagingErrorPayload } from './messaging-error.util';

describe('Messaging error mapping', () => {
  it('maps HTTP exceptions to typed error payloads', () => {
    expect(
      toMessagingErrorPayload(new ForbiddenException('Not allowed')),
    ).toEqual({
      code: 'FORBIDDEN',
      message: 'Not allowed',
    });
  });

  it('maps WS exceptions with explicit codes', () => {
    expect(
      toMessagingErrorPayload(
        new WsException({ code: 'FORBIDDEN', message: 'Not a participant' }),
      ),
    ).toEqual({
      code: 'FORBIDDEN',
      message: 'Not a participant',
    });
  });

  it('does not leak unknown error details', () => {
    expect(toMessagingErrorPayload(new Error('database exploded'))).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    });
  });

  it('emits a typed error event instead of the generic exception event', () => {
    const emit = jest.fn();
    const host = {
      switchToWs: () => ({
        getClient: () => ({ emit }) as unknown as Socket,
      }),
    } as unknown as ArgumentsHost;

    new MessagingExceptionFilter().catch(
      new ForbiddenException('Not allowed'),
      host,
    );

    expect(emit).toHaveBeenCalledWith('error', {
      code: 'FORBIDDEN',
      message: 'Not allowed',
    });
    expect(emit).not.toHaveBeenCalledWith('exception', expect.anything());
  });
});
