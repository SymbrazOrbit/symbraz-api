import { UserRole } from '../enums/user-role.enum';

export interface ICurrentUser {
  id: string;
  email: string;
  roles: UserRole[];
}
