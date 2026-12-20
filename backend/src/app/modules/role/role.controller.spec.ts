import { ForbiddenException } from '@nestjs/common';
import { UserRole } from 'src/core/enums/user-role';
import { RoleController } from './role.controller';
import { RoleService } from './role.service';

describe('RoleController: granting permissions', () => {
  const roleService = {
    create: jest.fn().mockResolvedValue({ id: 9 }),
    update: jest.fn().mockResolvedValue({ id: 9 }),
    permissionKeysForUser: jest.fn(),
  };
  const controller = new RoleController(roleService as unknown as RoleService);

  beforeEach(() => jest.clearAllMocks());

  it('lets an admin grant anything', async () => {
    await controller.create(
      { name: 'X', permissions: ['accounting:delete'] },
      { email: 'a@a.com', role: UserRole.ADMIN },
    );
    expect(roleService.create).toHaveBeenCalled();
    expect(roleService.permissionKeysForUser).not.toHaveBeenCalled();
  });

  it('lets an HR user grant only permissions they hold', async () => {
    roleService.permissionKeysForUser.mockResolvedValue(['hr:view', 'hr:create', 'cars:view']);
    const actor = { email: 'hr@a.com', role: UserRole.USER, roleId: 5 };

    await controller.create({ name: 'Y', permissions: ['cars:view'] }, actor);
    expect(roleService.create).toHaveBeenCalledTimes(1);

    await expect(
      controller.update(9, { permissions: ['cars:view', 'accounting:view'] }, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(roleService.update).not.toHaveBeenCalled();
  });
});
