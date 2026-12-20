import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UserRole } from 'src/core/enums/user-role';
import { Permission } from '../permission/permission.entity';
import { Role } from './role.entity';
import { RoleService } from './role.service';

const perm = (key: string): Permission => ({ id: 1, key }) as Permission;

function build() {
  const roleRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(async (role: Role) => ({ ...role, id: role.id ?? 99 })),
    delete: jest.fn(),
  };
  const permissionRepository = {
    find: jest.fn(async ({ where }: { where: { key: { _value: string[] } } }) =>
      where.key._value.map(perm),
    ),
  };
  const userRepository = {
    count: jest.fn().mockResolvedValue(0),
    createQueryBuilder: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    })),
  };
  const service = new RoleService(
    roleRepository as never,
    permissionRepository as never,
    userRepository as never,
  );
  return { service, roleRepository, permissionRepository, userRepository };
}

describe('RoleService', () => {
  describe('permissionKeysForUser', () => {
    it('reads and caches the keys of the user role id', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({
        id: 7,
        permissions: [perm('trips:view'), perm('billing:create')],
      });
      expect(await service.permissionKeysForUser({ roleId: 7 })).toEqual([
        'billing:create',
        'trips:view',
      ]);
      await service.permissionKeysForUser({ roleId: 7 });
      expect(roleRepository.findOne).toHaveBeenCalledTimes(1);
    });

    it('falls back to the system role named like the enum when there is no role id', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne
        .mockResolvedValueOnce({ id: 3 })
        .mockResolvedValueOnce({ id: 3, permissions: [perm('office:view')] });
      expect(await service.permissionKeysForUser({ role: UserRole.DATA_ENTRY })).toEqual([
        'office:view',
      ]);
    });

    it('returns nothing for a user with neither', async () => {
      const { service } = build();
      expect(await service.permissionKeysForUser({})).toEqual([]);
    });
  });

  describe('create', () => {
    it('rejects unknown permission keys', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue(null);
      await expect(
        service.create({ name: 'Auditor', permissions: ['billing:approve'] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a duplicate name', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 1, name: 'Auditor' });
      await expect(service.create({ name: 'Auditor', permissions: [] })).rejects.toThrow(
        'already exists',
      );
    });
  });

  describe('update', () => {
    it('never edits ADMIN', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 1, name: 'ADMIN', isSystem: true });
      await expect(service.update(1, { permissions: [] })).rejects.toThrow('cannot be edited');
    });

    it('does not rename a system role', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 2, name: 'USER', isSystem: true });
      await expect(service.update(2, { name: 'Staff' })).rejects.toThrow('cannot be renamed');
    });

    it('drops the cached keys so the change applies at once', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({
        id: 7,
        name: 'Auditor',
        isSystem: false,
        permissions: [perm('trips:view')],
      });
      await service.permissionKeysForRole(7);
      await service.update(7, { description: 'x' });
      roleRepository.findOne.mockClear();
      await service.permissionKeysForRole(7);
      expect(roleRepository.findOne).toHaveBeenCalledTimes(1);
    });
  });

  describe('delete', () => {
    it('refuses a system role', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 2, name: 'USER', isSystem: true });
      await expect(service.delete(2)).rejects.toThrow('cannot be deleted');
    });

    it('refuses a role that still has users', async () => {
      const { service, roleRepository, userRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 7, name: 'Auditor', isSystem: false });
      userRepository.count.mockResolvedValue(2);
      await expect(service.delete(7)).rejects.toThrow('assigned to 2 user');
      expect(roleRepository.delete).not.toHaveBeenCalled();
    });

    it('deletes an unused custom role', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 7, name: 'Auditor', isSystem: false });
      await service.delete(7);
      expect(roleRepository.delete).toHaveBeenCalledWith(7);
    });

    it('404s for a missing role', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue(null);
      await expect(service.delete(5)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('resolveUserRole', () => {
    it('a system role id sets the enum to its name', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 3, name: 'DATA_ENTRY', isSystem: true });
      expect(await service.resolveUserRole({ roleId: 3 })).toEqual({
        roleId: 3,
        role: UserRole.DATA_ENTRY,
      });
    });

    it('a custom role id leaves the enum as given', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 7, name: 'Auditor', isSystem: false });
      expect(await service.resolveUserRole({ roleId: 7, role: UserRole.USER })).toEqual({
        roleId: 7,
        role: UserRole.USER,
      });
    });

    it('an enum alone links the matching system role', async () => {
      const { service, roleRepository } = build();
      roleRepository.findOne.mockResolvedValue({ id: 2, name: 'USER' });
      expect(await service.resolveUserRole({ role: UserRole.USER })).toEqual({
        role: UserRole.USER,
        roleId: 2,
      });
    });
  });
});
