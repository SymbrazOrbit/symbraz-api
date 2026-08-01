import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ORG_PERMISSIONS_KEY } from '../decorators/require-org-permission.decorator';
import { OrganizationMemberProvider } from '../providers/organization-member.provider';
import { OrganizationMemberRole } from '../enums/organization-member-role.enum';
import { OrganizationMemberStatus } from '../enums/organization-member-status.enum';
import { PermissionVerb } from '../../common/enums/permission-verb.enum';
import { ICurrentUser } from '../../common/interfaces/current-user.interface';

interface IOrgGuardRequest {
  params: Record<string, string>;
  user: ICurrentUser;
}

@Injectable()
export class OrganizationRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly memberProvider: OrganizationMemberProvider,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<
      PermissionVerb[] | undefined
    >(ORG_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    // No decorator applied at all: this guard should not restrict the route.
    if (requiredPermissions === undefined) {
      return true;
    }

    const request = context.switchToHttp().getRequest<IOrgGuardRequest>();
    const organizationId = request.params.id;
    const user = request.user;

    if (!organizationId || !user) {
      throw new ForbiddenException('Organization context or user missing');
    }

    const membership = await this.memberProvider.findMembership(
      organizationId,
      user.id,
    );

    if (!membership || membership.status !== OrganizationMemberStatus.ACTIVE) {
      throw new ForbiddenException(
        'You are not an active member of this organization',
      );
    }

    // Empty array: membership alone is enough, no specific verb required.
    if (requiredPermissions.length === 0) {
      return true;
    }

    const isPrivileged =
      membership.role === OrganizationMemberRole.OWNER ||
      membership.role === OrganizationMemberRole.ADMIN;

    if (isPrivileged) {
      return true;
    }

    const hasAllRequiredPermissions = requiredPermissions.every((verb) =>
      membership.permissions.includes(verb),
    );

    if (!hasAllRequiredPermissions) {
      throw new ForbiddenException(
        'You do not have permission to perform this action',
      );
    }

    return true;
  }
}
