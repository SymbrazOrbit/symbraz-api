import { registerAs } from '@nestjs/config';

const DEFAULT_COMPLETED_DISPUTE_WINDOW_DAYS = 7;

export default registerAs('dispute', () => ({
  completedWindowDays: parseInt(
    process.env.DISPUTE_COMPLETED_WINDOW_DAYS ??
      `${DEFAULT_COMPLETED_DISPUTE_WINDOW_DAYS}`,
    10,
  ),
}));
