import { registerAs } from '@nestjs/config';

export default registerAs('africastalking', () => ({
  apiKey: process.env.AT_API_KEY || '',
  username: process.env.AT_USERNAME || '',
  senderId: process.env.AT_SENDER_ID || '',
}));
