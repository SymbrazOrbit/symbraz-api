export type MessagingErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'BAD_REQUEST'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface MessagingErrorPayload {
  code: MessagingErrorCode;
  message: string;
}

export interface MessagingAckSuccess<TMessage = string> {
  ok: true;
  message: TMessage;
}

export interface MessagingAckFailure {
  ok: false;
  error: MessagingErrorPayload;
}

export type MessagingAck<TMessage = string> =
  MessagingAckSuccess<TMessage> | MessagingAckFailure;
