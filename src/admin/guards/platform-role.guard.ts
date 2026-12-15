import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ADMIN_ROLES_KEY } from '../decorators/require-admin-role.decorator';
import { AdminAssignmentProvider } from '../providers/admin-assignment.provider';
import { AdminRole } from '../enums/admin-role.enum';
import { ICurrentUser } from '../../common/interfaces/current-user.interface';

@Injectable()
export class PlatformRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly assignmentProvider: AdminAssignmentProvider,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<AdminRole[]>(ADMIN_ROLES_KEY, [
      context.getHandler(), context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      throw new ForbiddenException('Admin role metadata is required for this route');
    }

    const request = context.switchToHttp().getRequest<{ user?: ICurrentUser }>();
    const user = request.user;
    if (!user?.id) {
      throw new ForbiddenException('You do not hold the required admin role for this action');
    }

    const activeRoles = await this.assignmentProvider.getActiveRoles(user.id);

    if (activeRoles.includes(AdminRole.SUPER_ADMIN)) return true;
    if (requiredRoles.some((r) => activeRoles.includes(r))) return true;

    throw new ForbiddenException('You do not hold the required admin role for this action');
  }
}