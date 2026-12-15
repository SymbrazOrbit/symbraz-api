import { UserRole } from '../../common/enums/user-role.enum';

export interface IJwtPayload {
  sub: string;
  email: string;
  roles: UserRole[];
  iat?: number;
  exp?: number;
}
