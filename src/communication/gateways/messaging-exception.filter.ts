import { ArgumentsHost, Catch } from '@nestjs/common';
import { BaseWsExceptionFilter } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { toMessagingErrorPayload } from './messaging-error.util';

@Catch()
export class MessagingExceptionFilter extends BaseWsExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const client = host.switchToWs().getClient<Socket>();
    client.emit('error', toMessagingErrorPayload(exception));
  }
}
