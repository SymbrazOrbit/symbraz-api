import { UserStatus } from '../enums/user-status.enum';

export const BLOCKED_USER_STATUSES: readonly UserStatus[] = [
  UserStatus.SUSPENDED,
  UserStatus.RESTRICTED,
  UserStatus.UNDER_REVIEW,
  UserStatus.DEACTIVATED_BY_USER,
  UserStatus.CLOSED,
];
