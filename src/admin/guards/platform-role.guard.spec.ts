import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlatformRoleGuard } from './platform-role.guard';
import { AdminRole } from '../enums/admin-role.enum';

describe('PlatformRoleGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;

  const assignmentProvider = {
    getActiveRoles: jest.fn(),
  };

  const guard = new PlatformRoleGuard(
    reflector,
    assignmentProvider as never,
  );

  const context = {
    getHandler: () => jest.fn(),
    getClass: () => class TestClass {},
    switchToHttp: () => ({
      getRequest: () => ({ user: { id: 'user-1' } }),
    }),
  } as never;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects when no admin role metadata is declared', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new ForbiddenException('Admin role metadata is required for this route'),
    );
    expect(assignmentProvider.getActiveRoles).not.toHaveBeenCalled();
  });

  it('allows a user with the required role', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue([
      AdminRole.FINANCE_ADMIN,
    ]);
    assignmentProvider.getActiveRoles.mockResolvedValue([
      AdminRole.FINANCE_ADMIN,
    ]);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});