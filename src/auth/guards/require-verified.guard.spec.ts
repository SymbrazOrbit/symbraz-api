import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { RequireVerifiedGuard } from './require-verified.guard';
import { UserService } from '../../user/user.service';
import { ICurrentUser } from '../../common/interfaces/current-user.interface';

describe('RequireVerifiedGuard', () => {
  const CURRENT_USER: ICurrentUser = {
    id: 'user-1',
    email: 'user@example.com',
    roles: [],
  };

  let guard: RequireVerifiedGuard;
  let userService: { getById: jest.Mock };

  function mockContext(user?: ICurrentUser): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(async () => {
    userService = { getById: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RequireVerifiedGuard,
        { provide: UserService, useValue: userService },
      ],
    }).compile();

    guard = module.get(RequireVerifiedGuard);
  });

  it('allows a user with both email and phone verified', async () => {
    userService.getById.mockResolvedValue({
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
    });

    await expect(guard.canActivate(mockContext(CURRENT_USER))).resolves.toBe(
      true,
    );
    expect(userService.getById).toHaveBeenCalledWith(CURRENT_USER.id);
  });

  it('rejects a user with neither email nor phone verified', async () => {
    userService.getById.mockResolvedValue({
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    });

    await expect(guard.canActivate(mockContext(CURRENT_USER))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects a user with only the email verified', async () => {
    userService.getById.mockResolvedValue({
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: null,
    });

    await expect(guard.canActivate(mockContext(CURRENT_USER))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects a user with only the phone verified', async () => {
    userService.getById.mockResolvedValue({
      emailVerifiedAt: null,
      phoneVerifiedAt: new Date(),
    });

    await expect(guard.canActivate(mockContext(CURRENT_USER))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects a request without an authenticated user', async () => {
    await expect(guard.canActivate(mockContext(undefined))).rejects.toThrow(
      ForbiddenException,
    );
    expect(userService.getById).not.toHaveBeenCalled();
  });
});
