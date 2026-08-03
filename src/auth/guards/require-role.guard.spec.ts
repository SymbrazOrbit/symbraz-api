import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequireRoleGuard } from './require-role.guard';
import { UserRole } from '../../common/enums/user-role.enum';
import { ICurrentUser } from '../../common/interfaces/current-user.interface';

describe('RequireRoleGuard', () => {
  const LEARNER: ICurrentUser = {
    id: 'learner-1',
    email: 'learner@example.com',
    roles: [UserRole.LEARNER],
  };

  let guard: RequireRoleGuard;
  let reflector: { getAllAndOverride: jest.Mock };

  function mockContext(user?: ICurrentUser): ExecutionContext {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(async () => {
    reflector = { getAllAndOverride: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RequireRoleGuard,
        { provide: Reflector, useValue: reflector },
      ],
    }).compile();

    guard = module.get(RequireRoleGuard);
  });

  it('allows a user who holds one of the required roles', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.LEARNER]);

    expect(guard.canActivate(mockContext(LEARNER))).toBe(true);
  });

  it('rejects a user who holds none of the required roles', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.LEARNER]);
    const tutor: ICurrentUser = { ...LEARNER, roles: [UserRole.TUTOR] };

    expect(() => guard.canActivate(mockContext(tutor))).toThrow(
      ForbiddenException,
    );
  });

  it('rejects a request without an authenticated user', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.LEARNER]);

    expect(() => guard.canActivate(mockContext(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('passes through when no required roles are declared', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(mockContext(LEARNER))).toBe(true);
  });
});
