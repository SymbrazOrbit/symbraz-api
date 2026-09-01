export const SMS_SENDER = Symbol('SMS_SENDER');

export interface ISmsSender {
  send(to: string, body: string): Promise<void>;
}