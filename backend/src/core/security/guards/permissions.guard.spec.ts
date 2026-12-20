import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleService } from 'src/app/modules/role/role.service';
import { UserRole } from 'src/core/enums/user-role';
import { RequirePermission } from '../decorators/require-permission.decorator';
import { PermissionsGuard } from './permissions.guard';

class Probe {
  @RequirePermission('billing', 'create')
  create(): void {}

  @RequirePermission(['trips', 'cars'], 'view')
  lookup(): void {}

  open(): void {}
}

function contextFor(handler: keyof Probe, user: unknown): ExecutionContext {
  return {
    getHandler: () => Probe.prototype[handler],
    getClass: () => Probe,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  const keysForUser = jest.fn();
  const guard = new PermissionsGuard(new Reflector(), {
    permissionKeysForUser: keysForUser,
  } as unknown as RoleService);

  beforeEach(() => keysForUser.mockReset());

  it('lets an endpoint without @RequirePermission through', async () => {
    await expect(guard.canActivate(contextFor('open', { id: 1 }))).resolves.toBe(true);
    expect(keysForUser).not.toHaveBeenCalled();
  });

  it('refuses when there is no user', async () => {
    await expect(guard.canActivate(contextFor('create', undefined))).resolves.toBe(false);
  });

  it('always lets the enum ADMIN through', async () => {
    await expect(
      guard.canActivate(contextFor('create', { id: 1, role: UserRole.ADMIN })),
    ).resolves.toBe(true);
    expect(keysForUser).not.toHaveBeenCalled();
  });

  it('allows a user whose role has the exact permission', async () => {
    keysForUser.mockResolvedValue(['billing:view', 'billing:create']);
    await expect(
      guard.canActivate(contextFor('create', { id: 2, role: UserRole.USER, roleId: 7 })),
    ).resolves.toBe(true);
  });

  it('refuses a user who only has view on that module', async () => {
    keysForUser.mockResolvedValue(['billing:view']);
    await expect(
      guard.canActivate(contextFor('create', { id: 2, role: UserRole.USER, roleId: 7 })),
    ).resolves.toBe(false);
  });

  it('accepts any one of several modules', async () => {
    keysForUser.mockResolvedValue(['cars:view']);
    await expect(
      guard.canActivate(contextFor('lookup', { id: 2, role: UserRole.USER })),
    ).resolves.toBe(true);
    keysForUser.mockResolvedValue(['drivers:view']);
    await expect(
      guard.canActivate(contextFor('lookup', { id: 2, role: UserRole.USER })),
    ).resolves.toBe(false);
  });
});
