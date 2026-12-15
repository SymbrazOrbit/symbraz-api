import { Injectable } from '@nestjs/common';
import {
  MESSAGE_RATE_LIMIT,
  MESSAGE_RATE_LIMIT_WINDOW_MS,
} from '../constants/message.constants';

interface RateLimitWindow {
  count: number;
  resetAt: number;
}

@Injectable()
export class MessagingRateLimiter {
  private readonly windows = new Map<string, RateLimitWindow>();

  consume(userId: string, now = Date.now()): boolean {
    const existing = this.windows.get(userId);

    if (!existing || existing.resetAt <= now) {
      this.windows.set(userId, {
        count: 1,
        resetAt: now + MESSAGE_RATE_LIMIT_WINDOW_MS,
      });
      return true;
    }

    if (existing.count >= MESSAGE_RATE_LIMIT) {
      return false;
    }

    existing.count += 1;
    return true;
  }
}
