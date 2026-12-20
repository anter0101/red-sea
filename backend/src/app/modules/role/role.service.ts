import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UserRole } from 'src/core/enums/user-role';
import { isPermissionKey, withImpliedView } from 'src/core/security/permissions.catalog';
import { Permission } from '../permission/permission.entity';
import { User } from '../user/user.entity';
import { CreateRoleDTO, RoleDTO, UpdateRoleDTO } from './dtos/role.dto';
import { Role } from './role.entity';

const ADMIN_ROLE_NAME: string = UserRole.ADMIN;

@Injectable()
export class RoleService {
  /** Permission keys per role id. Cleared when a role changes. */
  private readonly cache = new Map<number, string[]>();

  constructor(
    @InjectRepository(Role) private readonly roleRepository: Repository<Role>,
    @InjectRepository(Permission) private readonly permissionRepository: Repository<Permission>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
  ) {}

  async permissionKeysForRole(roleId: number): Promise<string[]> {
    const cached = this.cache.get(roleId);
    if (cached) {
      return cached;
    }
    const role = await this.roleRepository.findOne({
      where: { id: roleId },
      relations: ['permissions'],
    });
    const keys = (role?.permissions ?? []).map((p) => p.key).sort();
    this.cache.set(roleId, keys);
    return keys;
  }

  /**
   * Keys for a user. Users created before roles existed (or by code that only sets the enum)
   * have no role id, so they fall back to the system role with the same name.
   */
  async permissionKeysForUser(user: { roleId?: number | null; role?: string }): Promise<string[]> {
    if (user.roleId) {
      return this.permissionKeysForRole(user.roleId);
    }
    if (user.role) {
      const role = await this.roleRepository.findOne({ where: { name: user.role } });
      if (role) {
        return this.permissionKeysForRole(role.id);
      }
    }
    return [];
  }

  async findAll(): Promise<RoleDTO[]> {
    const roles = await this.roleRepository.find({
      relations: ['permissions'],
      order: { isSystem: 'DESC', name: 'ASC' },
    });
    const counts = await this.userCounts();
    return roles.map((role) => this.toDto(role, counts.get(role.id) ?? 0));
  }

  async getDto(id: number): Promise<RoleDTO> {
    const role = await this.getOrThrow(id, true);
    const counts = await this.userCounts();
    return this.toDto(role, counts.get(role.id) ?? 0);
  }

  async getOrThrow(id: number, withPermissions = false): Promise<Role> {
    const role = await this.roleRepository.findOne({
      where: { id },
      relations: withPermissions ? ['permissions'] : [],
    });
    if (!role) {
      throw new NotFoundException(`Role with id ${id} not found`);
    }
    return role;
  }

  async create(dto: CreateRoleDTO, by?: string): Promise<RoleDTO> {
    const name = dto.name.trim();
    await this.assertNameFree(name);
    const permissions = await this.resolvePermissions(dto.permissions);

    const role = new Role();
    role.name = name;
    role.description = dto.description;
    role.isSystem = false;
    role.permissions = permissions;
    role.createdBy = by;
    role.createdAt = new Date();
    const saved = await this.roleRepository.save(role);
    return this.getDto(saved.id);
  }

  async update(id: number, dto: UpdateRoleDTO, by?: string): Promise<RoleDTO> {
    const role = await this.getOrThrow(id, true);

    if (role.name === ADMIN_ROLE_NAME) {
      throw new BadRequestException('The ADMIN role cannot be edited');
    }
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (name !== role.name) {
        if (role.isSystem) {
          throw new BadRequestException('A system role cannot be renamed');
        }
        await this.assertNameFree(name, id);
        role.name = name;
      }
    }
    if (dto.description !== undefined) {
      role.description = dto.description;
    }
    if (dto.permissions !== undefined) {
      role.permissions = await this.resolvePermissions(dto.permissions);
    }
    role.updatedBy = by;
    role.updatedAt = new Date();
    await this.roleRepository.save(role);
    this.cache.delete(id);
    return this.getDto(id);
  }

  async delete(id: number): Promise<void> {
    const role = await this.getOrThrow(id);
    if (role.isSystem) {
      throw new BadRequestException('A system role cannot be deleted');
    }
    const users = await this.userRepository.count({ where: { roleId: id } });
    if (users > 0) {
      throw new BadRequestException(`Role is assigned to ${users} user(s); reassign them first`);
    }
    await this.roleRepository.delete(id);
    this.cache.delete(id);
  }

  /**
   * Keeps the legacy enum and the role id in step until the enum is removed:
   * a system role sets the enum to its name; a custom role leaves the enum alone;
   * with only an enum value, the matching system role is linked.
   */
  async resolveUserRole(input: {
    role?: UserRole;
    roleId?: number | null;
  }): Promise<{ role?: UserRole; roleId?: number }> {
    if (input.roleId) {
      const role = await this.getOrThrow(input.roleId);
      return {
        roleId: role.id,
        role: role.isSystem ? (role.name as UserRole) : input.role,
      };
    }
    if (input.role) {
      const role = await this.roleRepository.findOne({ where: { name: input.role } });
      return { role: input.role, roleId: role?.id };
    }
    return {};
  }

  private async assertNameFree(name: string, exceptId?: number): Promise<void> {
    const existing = await this.roleRepository.findOne({ where: { name } });
    if (existing && existing.id !== exceptId) {
      throw new BadRequestException(`Role "${name}" already exists`);
    }
  }

  private async resolvePermissions(keys: string[]): Promise<Permission[]> {
    const unique = [...new Set(keys)];
    const unknown = unique.filter((key) => !isPermissionKey(key));
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown permissions: ${unknown.join(', ')}`);
    }
    const wanted = withImpliedView(unique);
    if (wanted.length === 0) {
      return [];
    }
    return this.permissionRepository.find({ where: { key: In(wanted) } });
  }

  private async userCounts(): Promise<Map<number, number>> {
    const rows = await this.userRepository
      .createQueryBuilder('u')
      .select('u.role_id', 'roleId')
      .addSelect('COUNT(*)', 'count')
      .where('u.role_id IS NOT NULL')
      .groupBy('u.role_id')
      .getRawMany<{ roleId: number; count: string }>();
    return new Map(rows.map((row) => [Number(row.roleId), Number(row.count)]));
  }

  private toDto(role: Role, userCount: number): RoleDTO {
    return {
      id: role.id,
      name: role.name,
      description: role.description ?? undefined,
      isSystem: role.isSystem,
      permissions: (role.permissions ?? []).map((p) => p.key).sort(),
      userCount,
    };
  }
}
