import { HttpException, HttpStatus } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import {
  MessagingErrorCode,
  MessagingErrorPayload,
} from './interfaces/messaging-ack.interface';

const STATUS_ERROR_CODES: Partial<Record<number, MessagingErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
};

function extractMessage(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    return value;
  }

  if (value && typeof value === 'object' && 'message' in value) {
    const message = (value as { message?: unknown }).message;

    if (Array.isArray(message)) {
      return message.map(String).join(', ');
    }

    if (typeof message === 'string') {
      return message;
    }
  }

  return fallback;
}

export function toMessagingErrorPayload(
  exception: unknown,
): MessagingErrorPayload {
  if (exception instanceof WsException) {
    const error = exception.getError();
    const code =
      error &&
      typeof error === 'object' &&
      'code' in error &&
      typeof (error as { code?: unknown }).code === 'string'
        ? ((error as { code: MessagingErrorCode }).code ?? 'BAD_REQUEST')
        : 'BAD_REQUEST';

    return {
      code,
      message: extractMessage(error, exception.message || 'Request failed'),
    };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return {
      code: STATUS_ERROR_CODES[status] ?? 'INTERNAL_ERROR',
      message: extractMessage(
        exception.getResponse(),
        status >= 500 ? 'Internal server error' : exception.message,
      ),
    };
  }

  return {
    code: 'INTERNAL_ERROR',
    message: 'Internal server error',
  };
}
