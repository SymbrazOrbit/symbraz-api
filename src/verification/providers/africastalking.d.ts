declare module 'africastalking' {
  export interface AfricasTalkingOptions {
    format?: 'json' | 'xml';
    username: string;
    apiKey: string;
  }

  export interface SmsSendParams {
    to: string | string[];
    message: string;
    from?: string;
  }

  export interface SmsService {
    send(params: SmsSendParams): Promise<unknown>;
  }

  export interface AfricasTalkingClient {
    SMS: SmsService;
  }

  export default function africastalking(
    options: AfricasTalkingOptions,
  ): AfricasTalkingClient;
}