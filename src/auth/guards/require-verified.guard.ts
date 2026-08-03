import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { UserService } from '../../user/user.service';
import { ICurrentUser } from '../../common/interfaces/current-user.interface';

@Injectable()
export class RequireVerifiedGuard implements CanActivate {
  constructor(private readonly userService: UserService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const user = context
      .switchToHttp()
      .getRequest<{ user: ICurrentUser }>().user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    const fullUser = await this.userService.getById(user.id);

    if (!fullUser.emailVerifiedAt || !fullUser.phoneVerifiedAt) {
      throw new ForbiddenException(
        'Email and phone verification are required to perform this action',
      );
    }

    return true;
  }
}
