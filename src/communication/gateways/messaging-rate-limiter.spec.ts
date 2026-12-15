import { MessagingRateLimiter } from './messaging-rate-limiter';
import {
  MESSAGE_RATE_LIMIT,
  MESSAGE_RATE_LIMIT_WINDOW_MS,
} from '../constants/message.constants';

describe('MessagingRateLimiter', () => {
  it('limits sendMessage events per user and resets after the window', () => {
    const limiter = new MessagingRateLimiter();
    const start = 1_000_000;

    for (let i = 0; i < MESSAGE_RATE_LIMIT; i += 1) {
      expect(limiter.consume('user-1', start + i)).toBe(true);
    }

    expect(limiter.consume('user-1', start + 100)).toBe(false);
    expect(limiter.consume('user-2', start + 100)).toBe(true);
    expect(
      limiter.consume('user-1', start + MESSAGE_RATE_LIMIT_WINDOW_MS),
    ).toBe(true);
  });
});
